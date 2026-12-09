const jsonResponse = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") {
    return jsonResponse(405, { error: "Method not allowed." });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const exchangeRateApiKey = Deno.env.get("EXCHANGE_RATE_API_KEY");
  const cronSecret = request.headers.get("x-cron-secret");

  if (!supabaseUrl || !serviceRoleKey || !exchangeRateApiKey) {
    console.error("Country FX updater is missing required server configuration.");
    return jsonResponse(500, { error: "Country FX updater is not configured." });
  }

  if (!cronSecret) {
    return jsonResponse(401, { error: "Unauthorized." });
  }

  const supabaseHeaders = {
    apikey: serviceRoleKey,
    authorization: `Bearer ${serviceRoleKey}`,
    "content-type": "application/json",
  };

  let authorizationResponse: Response;
  try {
    authorizationResponse = await fetch(
      `${supabaseUrl}/rest/v1/rpc/verify_country_fx_cron_secret`,
      {
        method: "POST",
        headers: supabaseHeaders,
        body: JSON.stringify({ p_token: cronSecret }),
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    console.error("Could not verify the scheduled Country FX request.");
    return jsonResponse(503, { error: "Authorization service unavailable." });
  }

  if (!authorizationResponse.ok) {
    console.error(
      "Country FX scheduled-request verification failed.",
      authorizationResponse.status,
    );
    return jsonResponse(503, { error: "Authorization service unavailable." });
  }

  if (await authorizationResponse.json() !== true) {
    return jsonResponse(401, { error: "Unauthorized." });
  }

  let rateResponse: Response;
  try {
    rateResponse = await fetch(
      `https://v6.exchangerate-api.com/v6/${encodeURIComponent(exchangeRateApiKey)}/latest/USD`,
      { signal: AbortSignal.timeout(15_000) },
    );
  } catch {
    console.error("Exchange-rate request failed; existing Country rates were retained.");
    return jsonResponse(502, {
      error: "Exchange-rate request failed; existing rates were retained.",
    });
  }

  if (!rateResponse.ok) {
    console.error("Exchange-rate API returned an unsuccessful status.", rateResponse.status);
    return jsonResponse(502, {
      error: "Exchange-rate API failed; existing rates were retained.",
    });
  }

  let payload: unknown;
  try {
    payload = await rateResponse.json();
  } catch {
    console.error("Exchange-rate API returned invalid JSON; existing rates were retained.");
    return jsonResponse(502, {
      error: "Exchange-rate response was invalid; existing rates were retained.",
    });
  }

  if (
    !isRecord(payload) ||
    payload.result !== "success" ||
    payload.base_code !== "USD" ||
    !isRecord(payload.conversion_rates)
  ) {
    console.error("Exchange-rate API response was unsuccessful or malformed.");
    return jsonResponse(502, {
      error: "Exchange-rate response was invalid; existing rates were retained.",
    });
  }

  const rates: Record<string, number> = {};
  for (const [currencyCode, rate] of Object.entries(payload.conversion_rates)) {
    if (
      !/^[A-Z]{3}$/.test(currencyCode) ||
      typeof rate !== "number" ||
      !Number.isFinite(rate) ||
      rate <= 0
    ) {
      console.error("Exchange-rate API returned an invalid currency rate.");
      return jsonResponse(502, {
        error: "Exchange-rate data was invalid; existing rates were retained.",
      });
    }
    rates[currencyCode] = rate;
  }

  if (rates.USD !== 1) {
    console.error("Exchange-rate API returned a non-USD base rate.");
    return jsonResponse(502, {
      error: "Exchange-rate base was invalid; existing rates were retained.",
    });
  }

  let updateResponse: Response;
  try {
    updateResponse = await fetch(
      `${supabaseUrl}/rest/v1/rpc/update_country_fx_rates`,
      {
        method: "POST",
        headers: supabaseHeaders,
        body: JSON.stringify({ p_rates: rates }),
        signal: AbortSignal.timeout(15_000),
      },
    );
  } catch {
    console.error("Country FX database update failed; existing rates were retained.");
    return jsonResponse(503, {
      error: "Database update failed; existing rates were retained.",
    });
  }

  if (!updateResponse.ok) {
    console.error("Country FX database update failed.", updateResponse.status);
    return jsonResponse(500, {
      error: "Database update failed; existing rates were retained.",
    });
  }

  const updatedCountryCount: unknown = await updateResponse.json();
  if (typeof updatedCountryCount !== "number" || updatedCountryCount < 1) {
    console.error("Country FX database update returned an invalid row count.");
    return jsonResponse(500, {
      error: "Database update failed; existing rates were retained.",
    });
  }

  return jsonResponse(200, {
    success: true,
    updatedCountryCount,
    baseCurrency: "USD",
    rateUpdatedAtUtc: typeof payload.time_last_update_utc === "string"
      ? payload.time_last_update_utc
      : null,
  });
});
