import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabaseClient';

// Shared configured Supabase client used by existing storefront services.
export const backend = supabase;
export type { RealtimeChannel };
export const BACKEND_UNAVAILABLE = new Error('Supabase backend is unavailable.');
