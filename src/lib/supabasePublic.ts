const fallbackSupabaseUrl = 'https://ksnkroaxpmkzvetjvbpt.supabase.co';
const fallbackPublishableKey = 'sb_publishable_r6BW_2H1X39P5CGDLjIJAQ_Qei-gnzg';

export const supabaseUrl = (
  import.meta.env.VITE_SUPABASE_URL?.trim() || fallbackSupabaseUrl
).replace(/\/+$/, '');

export const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || fallbackPublishableKey;

export const publicSupabaseHeaders = {
  apikey: supabasePublishableKey,
  authorization: `Bearer ${supabasePublishableKey}`,
};
