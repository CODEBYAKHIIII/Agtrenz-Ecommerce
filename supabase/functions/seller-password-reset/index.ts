const corsHeaders = {
  "Access-Control-Allow-Origin": "https://sellers.agtrenz.com",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const origin = request.headers.get("origin");
    if (origin && origin !== "https://sellers.agtrenz.com") {
      return json({ error: "Origin not allowed." }, 403);
    }

    const { email } = await request.json();
    if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return json({ error: "Enter a valid email address." }, 400);
    }
    const normalizedEmail = email.trim().toLowerCase();
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!supabaseUrl || !serviceKey || !anonKey) {
      console.error("Missing required Supabase environment configuration.");
      return json({ error: "Password reset is temporarily unavailable. Please try again later." }, 500);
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
      return json({ error: "We could not verify this seller account. Please try again." }, 502);
    }
    const profiles = await profileResponse.json();
    const authUserId = Array.isArray(profiles) ? profiles[0]?.auth_user_id : null;
    if (!authUserId) {
      return json({ error: "No seller account exists with this email address." }, 404);
    }

    const authUserResponse = await fetch(
      `${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(authUserId)}`,
      { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
    );
    if (!authUserResponse.ok) {
      console.error("Seller auth account lookup failed:", authUserResponse.status);
      return json({ error: "No active seller login exists for this email address." }, 404);
    }
    const authUser = await authUserResponse.json();
    if (!authUser?.email_confirmed_at || authUser?.email?.toLowerCase() !== normalizedEmail) {
      return json({ error: "This seller account is not eligible for password recovery." }, 400);
    }

    const recoveryResponse = await fetch(`${supabaseUrl}/auth/v1/recover`, {
      method: "POST",
      headers: { apikey: anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email: normalizedEmail }),
    });
    if (!recoveryResponse.ok) {
      const detail = await recoveryResponse.text();
      console.error("Supabase recovery email request failed:", recoveryResponse.status, detail);
      return json({ error: "We could not send the verification code. Please wait and try again." }, recoveryResponse.status === 429 ? 429 : 502);
    }

    return json({ success: true, message: "Verification code sent successfully." });
  } catch (error) {
    console.error("Seller password reset request failed:", error);
    return json({ error: "Unexpected error. Please try again." }, 500);
  }
});
