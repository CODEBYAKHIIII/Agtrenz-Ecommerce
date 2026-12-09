/* eslint-disable no-control-regex */
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5.9.6";

const FIREBASE_PROJECT_ID = Deno.env.get("FIREBASE_PROJECT_ID") || "agtrenz-13d35";
const firebaseJwks = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"),
);
const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};

const jsonResponse = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isUuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

const readFirebaseClaims = async (request: Request) => {
  const authorization = request.headers.get("authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(authorization);
  if (!match) return null;

  try {
    const { payload } = await jwtVerify(match[1], firebaseJwks, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID,
      algorithms: ["RS256"],
    });
    if (typeof payload.sub !== "string" || payload.sub.length === 0) return null;
    return payload;
  } catch {
    return null;
  }
};

const getSupabaseConfig = () => ({
  url: Deno.env.get("SUPABASE_URL")?.replace(/\/+$/, ""),
  serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
});

const serviceHeaders = (serviceRoleKey: string) => ({
  apikey: serviceRoleKey,
  authorization: `Bearer ${serviceRoleKey}`,
  "content-type": "application/json",
});

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== "GET" && request.method !== "POST") {
    return jsonResponse(405, { error: "Method not allowed." });
  }

  const claims = await readFirebaseClaims(request);
  if (!claims) return jsonResponse(401, { error: "A valid Firebase sign-in is required." });

  const { url, serviceRoleKey } = getSupabaseConfig();
  if (!url || !serviceRoleKey) {
    console.error("User profile function is missing Supabase server configuration.");
    return jsonResponse(500, { error: "User profile service is not configured." });
  }

  const headers = serviceHeaders(serviceRoleKey);
  const firebaseUid = encodeURIComponent(claims.sub as string);

  if (request.method === "GET") {
    let response: Response;
    try {
      response = await fetch(
        `${url}/rest/v1/users?firebase_uid=eq.${firebaseUid}&select=role&limit=1`,
        { headers, signal: AbortSignal.timeout(10_000) },
      );
    } catch {
      return jsonResponse(503, { error: "Could not load the user profile. Try again." });
    }
    if (!response.ok) {
      console.error("User role lookup failed.", response.status);
      return jsonResponse(500, { error: "Could not load the user profile." });
    }

    const rows: unknown = await response.json();
    if (!Array.isArray(rows)) {
      return jsonResponse(500, { error: "User profile service returned invalid data." });
    }
    const role = rows.length > 0 && isRecord(rows[0]) ? rows[0].role : null;
    if (role !== null && role !== "buyer" && role !== "seller" && role !== "admin") {
      return jsonResponse(500, { error: "User profile contains an invalid role." });
    }
    return jsonResponse(200, { role });
  }

  const firebaseRole = claims.role;
  if (firebaseRole === "admin") {
    return jsonResponse(403, { error: "Admin profiles must be provisioned through the Supabase backend." });
  }
  if (firebaseRole !== undefined && firebaseRole !== "user" && firebaseRole !== "seller") {
    return jsonResponse(403, { error: "This account cannot be provisioned through signup." });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(400, { error: "Signup profile data must be valid JSON." });
  }
  if (!isRecord(body)) return jsonResponse(400, { error: "Signup profile data is required." });

  const role = firebaseRole === "seller" ? "seller" : "buyer";
  const fullName = typeof body.fullName === "string" ? body.fullName.trim().replace(/\s+/g, " ") : "";
  const countryId = body.countryId;
  const businessTypeId = role === "seller" ? body.businessTypeId : null;
  const verifiedPhone = typeof claims.phone_number === "string" ? claims.phone_number : null;
  const submittedPhone = typeof body.phone === "string" ? body.phone.replace(/[\s()-]/g, "") : null;
  const phone = verifiedPhone || submittedPhone || null;
  const email = typeof claims.email === "string" ? claims.email.trim().toLowerCase() : null;
  const emailVerified = claims.email_verified === true;
  const phoneVerified = verifiedPhone !== null;

  if (
    fullName.length < 2 ||
    fullName.length > 100 ||
    /\x00-\x1f\x7f/.test(fullName) ||
    !isUuid(countryId) ||
    (role === "seller" && !isUuid(businessTypeId))
  ) {
    return jsonResponse(400, { error: "Complete the required signup profile fields." });
  }
  if (phone !== null && !/^\+[1-9][0-9]{7,14}$/.test(phone)) {
    return jsonResponse(400, { error: "Enter a valid phone number with its country calling code." });
  }
  if (role === "seller" && (!email || !emailVerified || !phone)) {
    return jsonResponse(400, { error: "Seller signup requires a verified email and a phone number." });
  }
  if (!emailVerified && !phoneVerified) {
    return jsonResponse(403, { error: "Verify your email address or phone number before saving a profile." });
  }

  let response: Response;
  try {
    response = await fetch(`${url}/rest/v1/rpc/save_signup_profile`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        p_firebase_uid: claims.sub,
        p_role: role,
        p_full_name: fullName,
        p_email: email,
        p_phone: phone,
        p_country_id: countryId,
        p_business_type_id: businessTypeId,
        p_email_verified: emailVerified,
        p_phone_verified: phoneVerified,
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return jsonResponse(503, { error: "Could not save your profile. Retry to finish signup." });
  }
  if (!response.ok) {
    console.error("Signup profile write failed.", response.status);
    return jsonResponse(400, { error: "Could not save your profile. Check your signup details and retry." });
  }

  return jsonResponse(200, { success: true, role });
});
