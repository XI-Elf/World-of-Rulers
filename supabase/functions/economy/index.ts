// Edge Function "economy" (World of Rulers): what the economy of settlements needs from the map.
// { open: id } counts the land of the domain (data/landuse.bin.gz) and opens the economy of the settlement, once; then sends
// the land of every hex (0016_places.sql) and its terrain in the words of the almanac (data/sites.bin.gz, almanac_places.sql), also once;
// then the trees of every hex, what felling them yields for the whole hex (data/trees.bin.gz, migrations felling, trees_per_hex; docs/felling.md), also once.
// { road: [a, b], dirs: "0123…" } checks a road between two settlements found by the browser (directions of the steps, as
// for a pawn) and keeps its cost: freight and the time of carts. The rules and the rest are in migrations 0015_economy.sql and 0016_places.sql.
// Deploy without the gateway's JWT check (as settle and march): the player's token is verified below.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { cors, jsonFor, originAllowed, readBody, SERVICE_ROLE_KEY, SUPABASE_URL } from "../_shared/http.ts";
import { makeGround } from "../_shared/domainshape.js";
import { countLand, landCells, makeLanduse, makeSites, siteCells } from "../_shared/landuse.js";
import { checkRoute } from "../_shared/march.js";
import { makeTrees, treeCells } from "../_shared/trees.js";

const DATA = Deno.env.get("GROUND_URL") ?? "https://raw.githubusercontent.com/XI-Elf/World-of-Rulers/main/data";
const READY = !!(SUPABASE_URL && SERVICE_ROLE_KEY);
const admin = createClient(SUPABASE_URL || "http://missing-supabase-url.invalid", SERVICE_ROLE_KEY || "missing", {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Each file is read once per running copy of the function; a failed load is tried again next time.
function once<T>(name: string, make: (bytes: Uint8Array, w: number, h: number, meta: { kinds: string[][] }) => T) {
  let loading: Promise<T> | null = null;
  return () => loading ??= (async () => {
    const [m, b] = await Promise.all([fetch(`${DATA}/${name}.json`), fetch(`${DATA}/${name}.bin.gz`)]);
    if (!m.ok || !b.ok || !b.body) throw new Error(`${name}: ${m.status} ${b.status}`);
    const meta = await m.json();
    return make(new Uint8Array(await new Response(b.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()), meta.w, meta.h, meta);
  })().catch((e) => { loading = null; throw e; });
}
const loadLand = once("landuse", makeLanduse), loadGround = once("ground", makeGround), loadSites = once("sites", makeSites), loadTrees = once("trees", makeTrees);

const MAX_BODY = 100_000; // as in march: the longest roads are about ten thousand steps
const isId = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0;

Deno.serve(async (req) => {
  const json = jsonFor(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method === "GET") return json({ version: 5, ready: READY });
  if (req.method !== "POST") return json({ code: "method" }, 405);
  if (!READY) return json({ code: "server" }, 503);
  const origin = req.headers.get("origin");
  if (origin && !originAllowed(origin)) return json({ code: "forbidden" }, 403);

  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: who } = token ? await admin.auth.getUser(token) : { data: null };
  if (!who?.user?.id) return json({ code: "signed_out" }, 401);

  const body = await readBody(req, MAX_BODY);
  if (!body || body === "too_big") return json({ code: "bad_request" }, 400);
  const pair = body.road, ids = isId(body.open) ? [body.open] : Array.isArray(pair) && pair.length === 2 && pair.every(isId) && pair[0] !== pair[1] ? pair as number[] : null;
  if (!ids) return json({ code: "bad_request" }, 400);

  const { data: rows, error } = await admin.from("settlements").select("id, x, y, runs").in("id", ids);
  if (error) { console.error("economy", error); return json({ code: "server" }, 500); }
  if (rows.length !== ids.length) return json({ code: "gone" }, 404);

  let saved;
  try {
    if (ids.length === 1) {
      const land = await loadLand();
      saved = await admin.rpc("economy_open", { p_settlement: ids[0], p_land: countLand(land, rows[0].runs) });
      if (!saved.error) saved = await admin.rpc("economy_ground", { p_settlement: ids[0], p_cells: landCells(land, rows[0].runs) });
      if (!saved.error) {
        const sites = await loadSites();
        saved = await admin.rpc("economy_terrain", { p_settlement: ids[0], p_kinds: sites.kinds, p_cells: siteCells(sites, rows[0].runs) });
      }
      if (!saved.error) {
        const trees = await loadTrees();
        saved = await admin.rpc("economy_trees", { p_settlement: ids[0], p_cells: treeCells(trees, rows[0].runs) });
      }
    } else {
      const [a, b] = ids.map((id) => rows.find((r) => r.id === id)!);
      const road = checkRoute(await loadGround(), a.x, a.y, body.dirs as string);
      if (!("path" in road)) return json({ code: road.code }, 400);
      if (road.x !== b.x || road.y !== b.y) return json({ code: "bad_request" }, 400);
      saved = await admin.rpc("economy_route", { p_a: a.id, p_b: b.id, p_cost: road.cost });
    }
  } catch (e) { console.error("economy", e); return json({ code: "server" }, 503); }
  if (saved.error) { console.error("economy", saved.error); return json({ code: "server" }, 500); }
  return json({ ok: true });
});
