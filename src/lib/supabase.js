import { createClient } from '@supabase/supabase-js'

// Projekt-URL und anon key sind öffentlich (Zugriff regeln die RLS-Policies).
// Sie stehen hier als Rückfallwerte, damit die App auch ohne gesetzte
// Umgebungsvariablen (z. B. in Vercel) funktioniert.
const url = import.meta.env.VITE_SUPABASE_URL || 'https://ppvraxehhkvmhktjhiyg.supabase.co'
const key =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBwdnJheGVoaGt2bWhrdGpoaXlnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxNjIxMjAsImV4cCI6MjExMjczODEyMH0.eh6YlAMAsnCnA8tctgYas6Cr7TmeQOvHeLDDO9us1EE'

export const supabase = createClient(url, key)
