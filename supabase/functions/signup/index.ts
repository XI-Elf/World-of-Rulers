// Edge Function "signup" (World of Rulers), same principle as Amber Tails:
// the server creates an email+password account that is confirmed at once (no waiting for a letter),
// the player's row (public player name only if sent), and their first character (name, house, sex, looks) from the form.
// Anti-bot: allowed sites only, a hidden honeypot field, limits per IP and in total (public.signup_rate),
// and the Cloudflare Turnstile check when TURNSTILE_SECRET_KEY is set.
// Answers carry an error code (`code`); the site shows the text in the player's language.
// The player must accept the game documents (User Agreement, Game and Forum Rules, Privacy Policy) and confirm being 18+:
// body.terms is the accepted version; it is kept in the account's app_metadata (terms, terms_at).
// GET answers which parts are configured (true/false only, never values).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { cleanName, clientIp, EMAIL_RE, jsonFor, latinNameOk, LOOK_RE, nameBanned, originAllowed, readBody, SERVICE_ROLE_KEY, SUPABASE_URL, cors } from "../_shared/http.ts";

const TURNSTILE_SECRET = Deno.env.get("TURNSTILE_SECRET_KEY") ?? "";
const TERMS_VERSION = "1.0"; // js/legaltext.js TERMS_VERSION
const READY = !!(SUPABASE_URL && SERVICE_ROLE_KEY);
if (!READY) console.error("[config] signup is disabled: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY missing");
if (!TURNSTILE_SECRET) console.warn("[config] TURNSTILE_SECRET_KEY not set: signup works without a captcha");

const admin = createClient(SUPABASE_URL || "http://missing-supabase-url.invalid", SERVICE_ROLE_KEY || "missing", {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function turnstileOk(token: string, ip: string) {
  if (!TURNSTILE_SECRET) return true;
  if (!token) return false;
  const form = new FormData();
  form.append("secret", TURNSTILE_SECRET);
  form.append("response", token);
  if (ip) form.append("remoteip", ip);
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
  const j = await r.json().catch(() => ({}));
  return j.success === true;
}

Deno.serve(async (req) => {
  const json = jsonFor(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method === "GET") return json({ version: 8, ready: READY, captcha: !!TURNSTILE_SECRET, terms: TERMS_VERSION });
  if (req.method !== "POST") return json({ code: "method" }, 405);
  if (!READY) return json({ code: "closed" }, 503);
  const origin = req.headers.get("origin");
  if (origin && !originAllowed(origin)) return json({ code: "forbidden" }, 403);

  const body = await readBody(req);
  if (body === "too_big") return json({ code: "too_big" }, 413);
  if (!body) return json({ code: "bad_request" }, 400);

  // Honeypot: a hidden field real people never fill in.
  if (String(body.website ?? "") !== "") return json({ code: "failed" }, 400);

  if (String(body.terms ?? "") !== TERMS_VERSION) return json({ code: "terms" }, 400);

  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const name = cleanName(body.name);
  // The player name is optional (the registration form has none since 22.12.2026); when sent, it must be valid.
  if (name && !latinNameOk(name)) return json({ code: "bad_name" }, 400);
  if (name && nameBanned(name)) return json({ code: "banned_name" }, 400);
  if (email.length > 254 || !EMAIL_RE.test(email)) return json({ code: "bad_email" }, 400);
  if (password.length < 8 || password.length > 72) return json({ code: "bad_password" }, 400);
  const ch = body.character && typeof body.character === "object" ? body.character as Record<string, unknown> : null;
  const character = ch ? { name: cleanName(ch.name), house: cleanName(ch.house), sex: String(ch.sex ?? ""), look: String(ch.look ?? "") } : null;
  if (character) {
    if (!latinNameOk(character.name)) return json({ code: "bad_char_name" }, 400);
    if (!latinNameOk(character.house)) return json({ code: "bad_house" }, 400);
    if (nameBanned(character.name) || nameBanned(character.house)) return json({ code: "banned_name" }, 400);
    if (character.sex !== "m" && character.sex !== "f") return json({ code: "bad_sex" }, 400);
    // looks are rolled in the browser (rolls are unlimited, so there is nothing to cheat)
    if (!LOOK_RE.test(character.look)) return json({ code: "bad_look" }, 400);
  }

  const ip = clientIp(req);
  if (!(await turnstileOk(String(body.captcha ?? ""), ip))) return json({ code: "captcha" }, 400);

  if (name) {
    const { data: free, error: fe } = await admin.rpc("player_name_free", { p_name: name });
    if (fe) { console.error("player_name_free", fe); return json({ code: "server" }, 500); }
    if (!free) return json({ code: "name_taken" }, 400);
  }

  if (character) {
    const { data: free, error: he } = await admin.rpc("house_free", { p_house: character.house });
    if (he) { console.error("house_free", he); return json({ code: "server" }, 500); }
    if (!free) return json({ code: "house_taken" }, 400);
  }

  const { data: allowed, error: rateErr } = await admin.rpc("signup_rate", { p_ip: ip || "?" });
  if (rateErr) { console.error("signup_rate", rateErr); return json({ code: "server" }, 500); }
  if (!allowed) return json({ code: "rate" }, 429);

  const { data: made, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true,
    app_metadata: { terms: TERMS_VERSION, terms_at: new Date().toISOString() },
  });
  if (error || !made?.user) {
    if (error && /already/i.test(error.message)) return json({ code: "email_taken" }, 400);
    console.error("createUser", error);
    return json({ code: "failed" }, 400);
  }
  const uid = made.user.id;
  const { error: pe } = await admin.rpc("player_create", { p_user: uid, p_name: name });
  if (pe) {
    // the name was taken a moment ago by someone else: undo the account so the player can pick another name
    console.error("player_create", pe);
    await admin.auth.admin.deleteUser(uid);
    return json({ code: "name_taken" }, 400);
  }
  if (character) {
    const { error: ce } = await admin.rpc("character_create", { p_user: uid, p_name: character.name, p_house: character.house, p_sex: character.sex, p_look: character.look });
    if (ce) {
      // the house was taken a moment ago by another player: undo the account so the player can pick another house
      if (ce.message?.includes("house_taken")) { await admin.auth.admin.deleteUser(uid); return json({ code: "house_taken" }, 400); }
      console.error("character_create", ce); // the account stays; the character can be made again later
    }
  }
  return json({ ok: true });
});
