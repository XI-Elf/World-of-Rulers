// Shared by the edge functions of World of Rulers: allowed sites (CORS), JSON answers, client IP, field checks.
const ORIGIN_RE = /^https:\/\/world-of-rulers(-[a-z0-9-]+)?\.vercel\.app$/;
const EXTRA_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ??
  "https://xi-elf.github.io,http://localhost:3000,http://localhost:5173,http://localhost:8080").split(",").map((s) => s.trim()).filter(Boolean);
export const originAllowed = (o: string) => ORIGIN_RE.test(o) || EXTRA_ORIGINS.includes(o);

export function cors(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": originAllowed(origin) ? origin : "https://world-of-rulers.vercel.app",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    Vary: "Origin",
  };
}

export const jsonFor = (req: Request) => (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });

export const clientIp = (req: Request) =>
  (req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0] ?? "").trim();

/** Reads a JSON object body of at most 4 KB; null when it is too big or broken. */
export async function readBody(req: Request): Promise<Record<string, unknown> | "too_big" | null> {
  const raw = await req.text();
  if (raw.length > 4096) return "too_big";
  try { const v = JSON.parse(raw || "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : null; } catch { return null; }
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Player, character and house names: 2 to 40 letters or digits; spaces, hyphens, apostrophes and dots inside. */
export const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N}\p{M} '’.\-]{0,38}[\p{L}\p{N}\p{M}]$/u;
/** Code of a lord's looks: LOOK_RE of js/lordlook.js, also in migration 0003 (change together). */
export const LOOK_RE = /^2[0-9a-z][0-9a-z]$/;
// NFKC turns look-alike forms into plain letters (fullwidth "Ｂ" -> "B", ligatures) before the checks.
export const cleanName = (v: unknown) => String(v ?? "").normalize("NFKC").trim().replace(/\s+/g, " ");

// Letters of one name must come from one alphabet, so "Бaрс" (Cyrillic with a Latin "a") cannot pass for "Барс".
const SCRIPTS = [/\p{Script=Latin}/u, /\p{Script=Cyrillic}/u, /\p{Script=Greek}/u, /\p{Script=Armenian}/u, /\p{Script=Georgian}/u,
  /\p{Script=Arabic}/u, /\p{Script=Hebrew}/u];
export const oneScript = (s: string) => SCRIPTS.filter((re) => re.test(s)).length <= 1;

export const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
export const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
export const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
