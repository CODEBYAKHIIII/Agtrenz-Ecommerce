const allowedOrigins = new Set(["https://agtrenz.com","https://www.agtrenz.com","https://sellers.agtrenz.com","https://www.sellers.agtrenz.com"]);
const headers = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : "https://agtrenz.com",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Vary": "Origin",
});
const reply = (body: Record<string, unknown>, status = 200, origin: string | null = null) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers(origin), "Content-Type": "application/json" } });
const sha256 = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
};

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: headers(origin) });
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405, origin);
  if (origin && !allowedOrigins.has(origin)) return reply({ error: "Origin not allowed." }, 403, origin);
  try {
    const body = await req.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const requestedRole = body.role;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !["user", "seller"].includes(requestedRole)) {
      return reply({ error: "Enter a valid email address." }, 400, origin);
    }
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return reply({ error: "Signup verification is temporarily unavailable." }, 503, origin);
    const sourceIp = req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const [emailHash, ipHash] = await Promise.all([sha256(email), sha256(sourceIp)]);
    const rate = await fetch(`${url}/rest/v1/rpc/consume_signup_account_check_attempt`, {
      method: "POST",
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_email_hash: emailHash, p_ip_hash: ipHash }),
    });
    if (!rate.ok) {
      console.error("Signup lookup rate limit unavailable", rate.status);
      return reply({ error: "Signup is temporarily unavailable. Please try again later." }, 503, origin);
    }
    const limit = await rate.json();
    if (!limit?.allowed) return reply({ error: "Too many signup attempts. Please try again later.", retry_after_seconds: limit.retry_after_seconds }, 429, origin);
    let matched: any = null;
    for (let page = 1; page <= 20; page++) {
      const response = await fetch(`${url}/auth/v1/admin/users?page=${page}&per_page=1000`, {
        headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      });
      if (!response.ok) {
        console.error("Auth user lookup failed", response.status);
        return reply({ error: "We could not check this email right now. Please try again." }, 502, origin);
      }
      const data = await response.json();
      const users = Array.isArray(data.users) ? data.users : [];
      matched = users.find((user: any) => user.email?.toLowerCase() === email) || null;
      if (matched || users.length < 1000) break;
    }
    if (!matched) return reply({ exists: false }, 200, origin);
    const profileUrl = new URL("/rest/v1/users", url);
    profileUrl.searchParams.set("select", "role,auth_user_id");
    profileUrl.searchParams.set("email", `eq.${email}`);
    profileUrl.searchParams.set("limit", "1");
    const profileResponse = await fetch(profileUrl, { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } });
    if (!profileResponse.ok) return reply({ error: "We could not check the account type. Please try again." }, 502, origin);
    const profiles = await profileResponse.json();
    const role = profiles?.[0]?.role === "buyer" ? "user" : profiles?.[0]?.role || matched.user_metadata?.signup_role || null;
    return reply({
      exists: true, verified: Boolean(matched.email_confirmed_at),
      complete: matched.user_metadata?.signup_completed === true || Boolean(profiles?.[0]?.auth_user_id),
      role, samePortal: role === requestedRole || (requestedRole === "user" && role === "buyer"),
      next: !matched.email_confirmed_at ? "verify" : (matched.user_metadata?.signup_completed !== true && !profiles?.[0]?.auth_user_id ? "resume" : "login"),
    }, 200, origin);
  } catch (error) {
    console.error("Signup account check failed", error);
    return reply({ error: "Signup could not be checked. Please try again." }, 500, origin);
  }
});