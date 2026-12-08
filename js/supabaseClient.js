import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Project Settings > API Keys. The publishable key is public by design; RLS protects the data.
// Never put the secret key (sb_secret_...) or the Gemini key in frontend code.
const SUPABASE_URL = 'https://itzhrpmduthouptatfqz.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_dNjk1O6HX3iWY0wVoUPpVg_cJwngadv';

export const isConfigured =
  !SUPABASE_URL.includes('YOUR-') && !SUPABASE_ANON_KEY.includes('YOUR-');

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});