// Übernimmt alle Daten aus der Base44-App nach Supabase.
// Aufruf:  npm run migrate   (liest .env, braucht SUPABASE_SERVICE_ROLE_KEY)
// Das Skript kann gefahrlos mehrfach laufen (upsert über die alten IDs).
import { createClient } from '@supabase/supabase-js'
import { mkdir, writeFile } from 'node:fs/promises'

const APP_ID = process.env.BASE44_APP_ID || '6925816a2873a6c9c5b9230b'
const SUPABASE_URL = process.env.VITE_SUPABASE_URL
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
const LOGO_URL = 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6925816a2873a6c9c5b9230b/bf69c66bc_bb4ac644-254f-4331-8930-96be109990af.jpg'

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Bitte VITE_SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY in .env setzen.')
  process.exit(1)
}
const supabase = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })

// Base44-Entity -> Supabase-Tabelle (Reihenfolge wegen Fremdschlüsseln)
const MAP = [
  ['Player', 'players'],
  ['Opponent', 'opponents'],
  ['Game', 'games'],
  ['Penalty', 'penalties'],
  ['Payment', 'payments'],
  ['PenaltySettings', 'penalty_settings'],
  ['SeasonLock', 'season_locks'],
  ['CashbookEntry', 'cashbook_entries'],
]
const COLUMNS = {
  players: ['id', 'name', 'birthdate', 'nationality', 'photo_url', 'member_since', 'member_until', 'active', 'is_non_player', 'balance'],
  opponents: ['id', 'name', 'location', 'notes'],
  games: ['id', 'date', 'season', 'status', 'opponent', 'location', 'competition', 'home_away', 'opponent_total', 'exclude_from_penalties', 'kegel_only', 'participants', 'placement', 'player_results', 'total_volle', 'total_abraeumen', 'total_gesamt', 'total_fehlwurf', 'total_neuner', 'total_satzpunkte', 'total_mannschaftspunkte', 'total_bahnen_unter_140', 'opponent_satzpunkte', 'opponent_mannschaftspunkte', 'result'],
  penalties: ['id', 'player_id', 'player_name', 'game_id', 'type', 'description', 'amount', 'paid', 'date'],
  payments: ['id', 'player_id', 'player_name', 'amount', 'date', 'description'],
  penalty_settings: ['id', 'season', 'fehlwurf_amount', 'bahn_unter_140_amount', 'keine_100_neuner_amount', 'keine_100_neuner_threshold'],
  season_locks: ['id', 'season', 'locked_at', 'locked_by'],
  cashbook_entries: ['id', 'date', 'type', 'category', 'description', 'amount', 'player_id', 'player_name'],
}

async function fetchEntity(name) {
  const res = await fetch(`https://base44.app/api/apps/${APP_ID}/entities/${name}?limit=10000`)
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status} ${await res.text()}`)
  return res.json()
}

async function copyFile(url, folder) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Download fehlgeschlagen: ${url}`)
  const buf = Buffer.from(await res.arrayBuffer())
  const type = res.headers.get('content-type') || 'image/jpeg'
  const ext = (url.split('?')[0].split('.').pop() || 'jpg').toLowerCase()
  const path = `${folder}/${url.split('/').pop().split('?')[0].replace(/[^\w.-]/g, '_') || `${Date.now()}.${ext}`}`
  const { error } = await supabase.storage.from('public-files').upload(path, buf, { contentType: type, upsert: true })
  if (error) throw error
  return supabase.storage.from('public-files').getPublicUrl(path).data.publicUrl
}

const pick = (row, cols) => {
  const out = Object.fromEntries(cols.filter((c) => row[c] !== undefined).map((c) => [c, row[c] === '' ? null : row[c]]))
  if (row.created_date) out.created_date = row.created_date
  if (row.updated_date) out.updated_date = row.updated_date
  return out
}

async function main() {
  await mkdir('migration-backup', { recursive: true })
  const data = {}
  for (const [entity] of MAP) {
    data[entity] = await fetchEntity(entity)
    console.log(`Gelesen: ${entity} (${data[entity].length})`)
  }
  await writeFile(`migration-backup/base44-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2))
  console.log('Sicherung gespeichert in migration-backup/')

  // Logo für das Frontend
  try {
    const res = await fetch(LOGO_URL)
    await writeFile('public/logo.jpg', Buffer.from(await res.arrayBuffer()))
    console.log('Logo gespeichert: public/logo.jpg')
  } catch (e) { console.warn('Logo konnte nicht geladen werden:', e.message) }

  // Spielerfotos umziehen
  for (const p of data.Player) {
    if (p.photo_url && !p.photo_url.startsWith(SUPABASE_URL)) {
      try { p.photo_url = await copyFile(p.photo_url, 'players') } catch (e) { console.warn(`Foto von ${p.name}:`, e.message) }
    }
  }

  const playerIds = new Set(data.Player.map((p) => p.id))
  const gameIds = new Set(data.Game.map((g) => g.id))

  for (const [entity, table] of MAP) {
    let rows = data[entity].map((r) => pick(r, COLUMNS[table]))
    if (table === 'penalties' || table === 'payments') {
      const before = rows.length
      rows = rows.filter((r) => playerIds.has(r.player_id))
      if (rows.length < before) console.warn(`${table}: ${before - rows.length} Einträge ohne vorhandenen Spieler übersprungen`)
    }
    if (table === 'penalties') rows.forEach((r) => { if (r.game_id && !gameIds.has(r.game_id)) r.game_id = null })
    if (rows.length === 0) continue
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await supabase.from(table).upsert(rows.slice(i, i + 500), { onConflict: 'id' })
      if (error) throw new Error(`${table}: ${error.message}`)
    }
    console.log(`Übernommen: ${table} (${rows.length})`)
  }
  console.log('Fertig.')
}

main().catch((e) => { console.error(e); process.exit(1) })
