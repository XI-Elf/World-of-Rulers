// Edge Function "settle" (World of Rulers): a signed-in player founds a settlement on a cell.
// The browser sends only the cell and the name. The terrain comes from data/ground.bin.gz of the main branch
// (tools/build_ground.mjs), the random shape of the domain is rolled here, and the database checks the rest
// (limit, 24 hours, distance, taken cells) in one transaction: migration 0006_settlements.sql.
// Deploy without the gateway's JWT check (as signup and signin): the player's token is verified below.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { cleanName, cors, jsonFor, latinNameOk, nameBanned, originAllowed, readBody, SERVICE_ROLE_KEY, SUPABASE_URL } from "../_shared/http.ts";
import { GROUND, makeGround, rollDomain, toRuns } from "../_shared/domainshape.js";

const DATA = Deno.env.get("GROUND_URL") ?? "https://raw.githubusercontent.com/XI-Elf/World-of-Rulers/main/data";
const READY = !!(SUPABASE_URL && SERVICE_ROLE_KEY);
const admin = createClient(SUPABASE_URL || "http://missing-supabase-url.invalid", SERVICE_ROLE_KEY || "missing", {
  auth: { persistSession: false, autoRefreshToken: false },
});

// The terrain is read once per running copy of the function; a failed load is tried again next time.
type Ground = ReturnType<typeof makeGround>;
let loading: Promise<Ground> | null = null;
const loadGround = () => loading ??= (async () => {
  const [m, b] = await Promise.all([fetch(`${DATA}/ground.json`), fetch(`${DATA}/ground.bin.gz`)]);
  if (!m.ok || !b.ok || !b.body) throw new Error(`ground: ${m.status} ${b.status}`);
  const { w, h } = await m.json();
  const bytes = new Uint8Array(await new Response(b.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  return makeGround(bytes, w, h);
})().catch((e) => { loading = null; throw e; });
loadGround().catch(() => {}); // at once, while the player's token is checked: a new copy of the function answers sooner

const STATUS: Record<string, number> = { rate: 429, busy: 409 };

Deno.serve(async (req) => {
  const json = jsonFor(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method === "GET") return json({ version: 4, ready: READY });
  if (req.method !== "POST") return json({ code: "method" }, 405);
  if (!READY) return json({ code: "server" }, 503);
  const origin = req.headers.get("origin");
  if (origin && !originAllowed(origin)) return json({ code: "forbidden" }, 403);

  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: who } = token ? await admin.auth.getUser(token) : { data: null };
  const user = who?.user?.id;
  if (!user) return json({ code: "signed_out" }, 401);

  const body = await readBody(req);
  if (!body || body === "too_big") return json({ code: "bad_request" }, 400);
  const x = body.x, y = body.y, name = cleanName(body.name);
  if (!Number.isInteger(x) || !Number.isInteger(y)) return json({ code: "bad_request" }, 400);
  // An empty name is allowed: the first domain is named by the database (house + "stead", migration 0008).
  if (name && !latinNameOk(name)) return json({ code: "bad_name" }, 400);
  if (name && nameBanned(name)) return json({ code: "banned_name" }, 400);
  const cx = x as number, cy = y as number;

  let ground: Ground;
  try { ground = await loadGround(); } catch (e) { console.error("ground", e); return json({ code: "server" }, 503); }
  const g = ground.at(cx, cy);
  if (g !== GROUND.GOOD) return json({ code: g === GROUND.ROUGH ? "rough" : "water" }, 400);

  // Someone may take a cell between the two steps: then the shape is rolled again around them.
  for (let i = 0; i < 3; i++) {
    const site = await admin.rpc("settlement_site", { p_user: user, p_x: cx, p_y: cy });
    if (site.error) return fail(site.error);
    const taken = new Set((site.data as number[][]).map(([a, b]) => `${a},${b}`));
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const domain = rollDomain(ground, cx, cy, seed, (a: number, b: number) => taken.has(`${a},${b}`));
    if (!domain) return json({ code: "no_room" }, 400);
    const made = await admin.rpc("settlement_found", { p_user: user, p_x: cx, p_y: cy, p_name: name, p_runs: toRuns(domain) });
    if (!made.error) return json({ ok: true, id: made.data });
    if (!made.error.message.includes("settle: busy")) return fail(made.error);
  }
  return json({ code: "busy" }, 409);

  function fail(error: { message: string }) {
    const code = /^(?:settle|rename): (\w+)$/.exec(error.message)?.[1];
    if (!code) { console.error("settle", error); return json({ code: "server" }, 500); }
    return json({ code }, STATUS[code] ?? 400);
  }
});
