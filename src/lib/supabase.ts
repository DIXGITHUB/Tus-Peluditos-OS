import { createClient } from '@supabase/supabase-js'

// La publishable key es pública por diseño; los datos están protegidos con RLS.
export const SUPABASE_URL = 'https://lhrqycggpmxaigauxbkp.supabase.co'
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string

export const supabase = createClient(SUPABASE_URL, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'tp-os-auth' },
})
export const WEB_URL = 'https://dixgithub.github.io/Tus-Peluditos-OS/'
