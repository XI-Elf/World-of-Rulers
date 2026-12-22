// Edge Function "signin" (World of Rulers): sign in with a player name or an email and a password.
// For a player name the email is looked up on the server (public.login_email, service role only) and never
// sent to the browser. The password check itself is Supabase Auth's (grant_type=password); the answer is
// Supabase's session (access and refresh tokens), the same as a direct email sign-in.
// Unknown name and wrong password give the same answer (`bad_login`). 20 attempts per minute per IP.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { ANON_KEY, clientIp, cors, jsonFor, originAllowed, readBody, SERVICE_ROLE_KEY, SUPABASE_URL } from "../_shared/http.ts";

const READY = !!(SUPABASE_URL && SERVICE_ROLE_KEY);
if (!READY) console.error("[config] signin is disabled: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY missing");
const admin = createClient(SUPABASE_URL || "http://missing-supabase-url.invalid", SERVICE_ROLE_KEY || "missing", {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve(async (req) => {
  const json = jsonFor(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json({ code: "method" }, 405);
  if (!READY) return json({ code: "closed" }, 503);
  const origin = req.headers.get("origin");
  if (origin && !originAllowed(origin)) return json({ code: "forbidden" }, 403);

  const body = await readBody(req);
  if (body === "too_big") return json({ code: "too_big" }, 413);
  if (!body) return json({ code: "bad_request" }, 400);
  const login = String(body.login ?? "").trim();
  const password = String(body.password ?? "");
  if (!login || login.length > 254 || !password || password.length > 72) return json({ code: "bad_login" }, 400);

  const { data: allowed, error: rateErr } = await admin.rpc("login_rate", { p_ip: clientIp(req) || "?" });
  if (rateErr) { console.error("login_rate", rateErr); return json({ code: "server" }, 500); }
  if (!allowed) return json({ code: "rate" }, 429);

  let email = login.toLowerCase();
  if (!login.includes("@")) {
    const { data, error } = await admin.rpc("login_email", { p_name: login });
    if (error) { console.error("login_email", error); return json({ code: "server" }, 500); }
    if (!data) return json({ code: "bad_login" }, 400);
    email = String(data);
  }

  // the project's public key: from the environment, otherwise the one the site sent (it is public anyway)
  const apikey = ANON_KEY || String(req.headers.get("apikey") ?? "");
  const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey },
    body: JSON.stringify({ email, password }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (r.status === 429) return json({ code: "rate" }, 429);
    if (r.status >= 500) { console.error("auth token", r.status); return json({ code: "server" }, 502); }
    return json({ code: "bad_login" }, 400);
  }
  return json({
    access_token: j.access_token, refresh_token: j.refresh_token, expires_in: j.expires_in, expires_at: j.expires_at,
    user: j.user ? { id: j.user.id, email: j.user.email } : null,
  });
});
