// Edge Function "march" (World of Rulers): a pawn of the signed-in player appears on the map or walks to another cell.
// The browser sends { pawn, appear: [x, y] } or { pawn, from: [x, y], dirs: "0123…" } (directions of the steps).
// The terrain comes from data/ground.bin.gz of the main branch and is checked here cell by cell; the database keeps
// the road and the time of arrival (migration 0013_march.sql), nothing has to run while the pawn walks.
// Deploy without the gateway's JWT check (as settle): the player's token is verified below.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { cors, jsonFor, originAllowed, readBody, SERVICE_ROLE_KEY, SUPABASE_URL } from "../_shared/http.ts";
import { GROUND, makeGround } from "../_shared/domainshape.js";
import { checkRoute, STEP_SEC } from "../_shared/march.js";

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

const STATUS: Record<string, number> = { rate: 429, moved: 409, walking: 409 };
// A walk has no limit of length: this only keeps junk out (the longest roads of the continent are about ten thousand steps).
const MAX_BODY = 100_000;
const isCell = (v: unknown): v is [number, number] =>
  Array.isArray(v) && v.length === 2 && v.every((n) => Number.isInteger(n) && Math.abs(n) < 100000);

Deno.serve(async (req) => {
  const json = jsonFor(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method === "GET") return json({ version: 1, ready: READY });
  if (req.method !== "POST") return json({ code: "method" }, 405);
  if (!READY) return json({ code: "server" }, 503);
  const origin = req.headers.get("origin");
  if (origin && !originAllowed(origin)) return json({ code: "forbidden" }, 403);

  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: who } = token ? await admin.auth.getUser(token) : { data: null };
  const user = who?.user?.id;
  if (!user) return json({ code: "signed_out" }, 401);

  const body = await readBody(req, MAX_BODY);
  if (!body || body === "too_big") return json({ code: "bad_request" }, 400);
  const cell = body.appear ?? body.from, pawn = body.pawn;
  if (!Number.isSafeInteger(pawn)) return json({ code: "bad_request" }, 400);
  if (!isCell(cell)) return json({ code: "bad_request" }, 400);
  const [x, y] = cell;

  let ground: Ground;
  try { ground = await loadGround(); } catch (e) { console.error("ground", e); return json({ code: "server" }, 503); }

  if (body.appear) {
    const g = ground.at(x, y);
    if (g !== GROUND.GOOD && g !== GROUND.ROUGH) return json({ code: "water" }, 400);
    return answer(await admin.rpc("pawn_appear", { p_user: user, p_character: pawn, p_x: x, p_y: y }));
  }
  const road = checkRoute(ground, x, y, body.dirs as string);
  if (!("path" in road)) return json({ code: road.code }, 400);
  if (ground.at(road.x!, road.y!) === GROUND.INLAND) return json({ code: "water" }, 400); // one does not stop in the water
  return answer(await admin.rpc("pawn_march", {
    p_user: user, p_character: pawn, p_x: x, p_y: y, p_path: road.path, p_to_x: road.x, p_to_y: road.y, p_sec: road.cost! * STEP_SEC,
  }));

  function answer({ error }: { error: { message: string } | null }) {
    if (!error) return json({ ok: true });
    const code = /^(?:pawn|rename): (\w+)$/.exec(error.message)?.[1];
    if (!code) { console.error("march", error); return json({ code: "server" }, 500); }
    return json({ code }, STATUS[code] ?? 400);
  }
});
