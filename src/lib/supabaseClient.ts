import { createClient } from '@supabase/supabase-js';
import { supabasePublishableKey, supabaseUrl } from './supabasePublic';

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true, flowType: 'implicit' },
});
