import { DEFAULT_SUPABASE_ANON_KEY, DEFAULT_SUPABASE_URL } from '../src/lib/supabaseConfig.js'

// Supabase pausiert Free-Projekte nach 7 Tagen ohne genug Datenbankzugriffe.
// Vercel ruft diese Funktion täglich auf (Zeiten in vercel.json, "crons").
// Sie liest nur je eine ID aus öffentlich lesbaren Tabellen.
const TABLES = ['players', 'opponents', 'games', 'season_locks', 'penalty_settings']

export async function GET() {
  const url = process.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY

  const failed = []
  await Promise.all(
    TABLES.map(async (table) => {
      try {
        const res = await fetch(`${url}/rest/v1/${table}?select=id&limit=1`, {
          headers: { apikey: key, Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(8000),
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        await res.json()
      } catch (err) {
        console.error(`keepalive ${table}: ${err.message}`)
        failed.push(table)
      }
    }),
  )

  return Response.json(
    { ok: failed.length === 0, failed },
    { status: failed.length ? 502 : 200, headers: { 'Cache-Control': 'no-store' } },
  )
}
