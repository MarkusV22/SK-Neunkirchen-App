import { createClient } from '@supabase/supabase-js'
import { DEFAULT_SUPABASE_ANON_KEY, DEFAULT_SUPABASE_URL } from './supabaseConfig.js'

const url = import.meta.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY

export const supabase = createClient(url, key)
