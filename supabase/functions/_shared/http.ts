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

/** Reads a JSON object body of at most `max` characters (4 KB); null when it is broken. */
export async function readBody(req: Request, max = 4096): Promise<Record<string, unknown> | "too_big" | null> {
  const raw = await req.text();
  if (raw.length > max) return "too_big";
  try { const v = JSON.parse(raw || "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : null; } catch { return null; }
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Code of a lord's looks: LOOK_RE of js/lordlook.js, also in migration 0003 (change together). */
export const LOOK_RE = /^2[0-9a-z][0-9a-z]$/;
// NFKC turns look-alike forms into plain letters (fullwidth "Ｂ" -> "B"); a typographic apostrophe becomes '.
export const cleanName = (v: unknown) => String(v ?? "").normalize("NFKC").replace(/[\u2019\u02BC]/g, "'").trim().replace(/\s+/g, " ");

// Lord, house and domain names (game author's rule, 24.12.2026): Latin letters A-Z only, single spaces and
// apostrophes between letters, no digits or other signs, 2 to 40 characters. Same as js/namerule.js (change together).
export const LATIN_NAME_RE = /^[A-Za-z](?:[A-Za-z]|[ '](?=[A-Za-z]))*$/;
export const latinNameOk = (s: string) => s.length >= 2 && s.length <= 40 && LATIN_NAME_RE.test(s);

export const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
export const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
export const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
