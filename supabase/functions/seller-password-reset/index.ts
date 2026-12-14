const allowedOrigins = new Set([
  "https://sellers.agtrenz.com",
  "https://www.sellers.agtrenz.com",
]);
const corsHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : "https://sellers.agtrenz.com",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
  "Cache-Control": "no-store",
  "Vary": "Origin",
});
const json = (body: Record<string, unknown>, status = 200, origin: string | null = null) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json" },
  });

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("origin");
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(origin) });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);

  try {
    if (origin && !allowedOrigins.has(origin)) return json({ error: "Origin not allowed." }, 403, origin);
    const { email } = await request.json();
    if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return json({ error: "Enter a valid email address." }, 400, origin);
    }

    const normalizedEmail = email.trim().toLowerCase();
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!supabaseUrl || !serviceKey || !anonKey) {
      console.error("Missing required Supabase environment configuration.");
      return json({ error: "Password reset is temporarily unavailable. Please try again later." }, 500, origin);
    }

    // Apply atomic server-side limits to both the email address and source IP.
    const sourceIp =
      request.headers.get("cf-connecting-ip") ||
      request.headers.get("x-real-ip") ||
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";
    const sha256 = async (value: string) => {
      const bytes = new TextEncoder().encode(value);
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
    };
    const [emailHash, ipHash] = await Promise.all([
      sha256(normalizedEmail),
      sha256(sourceIp),
    ]);
    const limitResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/consume_seller_password_reset_attempt`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p_email_hash: emailHash, p_ip_hash: ipHash }),
    });
    if (!limitResponse.ok) {
      console.error("Seller password reset rate-limit check failed:", limitResponse.status, await limitResponse.text());
      return json({ error: "Password recovery is temporarily unavailable. Please try again later." }, 503, origin);
    }
    const limit = await limitResponse.json();
    if (!limit?.allowed) {
      const retryAfter = Math.max(1, Number(limit.retry_after_seconds) || 3600);
      return new Response(JSON.stringify({
        error: "Recovery limit exceeded. Please try again after one hour.",
        retry_after_seconds: retryAfter,
      }), {
        status: 429,
        headers: {
          ...corsHeaders(origin),
          "Content-Type": "application/json",
          "Retry-After": String(retryAfter),
        },
      });
    }

    const profileUrl = new URL("/rest/v1/users", supabaseUrl);
    profileUrl.searchParams.set("select", "auth_user_id");
    profileUrl.searchParams.set("email", `eq.${normalizedEmail}`);
    profileUrl.searchParams.set("role", "eq.seller");
    profileUrl.searchParams.set("auth_user_id", "not.is.null");
    profileUrl.searchParams.set("limit", "1");
    const profileResponse = await fetch(profileUrl, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
    });
    if (!profileResponse.ok) {
      console.error("Seller profile lookup failed:", profileResponse.status, await profileResponse.text());
      return json({ error: "We could not verify this seller account. Please try again." }, 502, origin);
    }

    const profiles = await profileResponse.json();
    const authUserId = Array.isArray(profiles) ? profiles[0]?.auth_user_id : null;
    if (!authUserId) return json({ error: "No seller account exists with this email address." }, 404, origin);

    const authUserResponse = await fetch(
      `${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(authUserId)}`,
      { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
    );
    if (!authUserResponse.ok) {
      console.error("Seller auth account lookup failed:", authUserResponse.status);
      return json({ error: "No active seller login exists for this email address." }, 404, origin);
    }
    const authUser = await authUserResponse.json();
    if (!authUser?.email_confirmed_at || authUser?.email?.toLowerCase() !== normalizedEmail) {
      return json({ error: "This seller account is not eligible for password recovery." }, 400, origin);
    }

    const recoveryResponse = await fetch(`${supabaseUrl}/auth/v1/recover`, {
      method: "POST",
      headers: { apikey: anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email: normalizedEmail }),
    });
    if (!recoveryResponse.ok) {
      console.error("Supabase recovery email request failed:", recoveryResponse.status, await recoveryResponse.text());
      return json(
        { error: "We could not send the verification code. Please wait and try again." },
        recoveryResponse.status === 429 ? 429 : 502,
        origin,
      );
    }

    return json({ success: true, message: "Verification code sent successfully." }, 200, origin);
  } catch (error) {
    console.error("Seller password reset request failed:", error);
    return json({ error: "Unexpected error. Please try again." }, 500, origin);
  }
});
