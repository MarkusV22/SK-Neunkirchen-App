// Kleine Datenschicht mit derselben Form wie die alten Base44-Entities
// (list / filter / create / update / delete / bulkCreate).
import { supabase } from './supabase'

const TABLES = {
  Player: 'players',
  Opponent: 'opponents',
  Game: 'games',
  Penalty: 'penalties',
  Payment: 'payments',
  PenaltySettings: 'penalty_settings',
  SeasonLock: 'season_locks',
  CashbookEntry: 'cashbook_entries',
}

const NUMERIC = ['amount', 'balance']
const clean = (row) => {
  if (!row) return row
  const out = { ...row }
  for (const k of NUMERIC) if (out[k] !== null && out[k] !== undefined) out[k] = Number(out[k])
  return out
}
const unwrap = ({ data, error }) => {
  if (error) throw error
  return Array.isArray(data) ? data.map(clean) : clean(data)
}
// Leere Strings bei Datumsfeldern in null umwandeln (Postgres akzeptiert '' nicht)
const prepare = (data) => {
  const out = { ...data }
  delete out.id
  delete out.created_date
  delete out.updated_date
  for (const [k, v] of Object.entries(out)) {
    if (v === '' && /date|birthdate|member_/.test(k)) out[k] = null
  }
  return out
}

function entity(table) {
  const order = (q, sort) => {
    if (!sort) return q.order('created_date', { ascending: false })
    const desc = sort.startsWith('-')
    return q.order(desc ? sort.slice(1) : sort, { ascending: !desc })
  }
  return {
    list: async (sort) => unwrap(await order(supabase.from(table).select('*'), sort)),
    filter: async (where, sort) => unwrap(await order(supabase.from(table).select('*').match(where), sort)),
    get: async (id) => unwrap(await supabase.from(table).select('*').eq('id', id).maybeSingle()),
    create: async (data) => unwrap(await supabase.from(table).insert(prepare(data)).select().single()),
    bulkCreate: async (rows) => unwrap(await supabase.from(table).insert(rows.map(prepare)).select()),
    update: async (id, data) => unwrap(await supabase.from(table).update(prepare(data)).eq('id', id).select().single()),
    delete: async (id) => unwrap(await supabase.from(table).delete().eq('id', id)),
  }
}

export const db = Object.fromEntries(Object.entries(TABLES).map(([k, t]) => [k, entity(t)]))

// Ersatz für Base44 Core.UploadFile: lädt ins öffentliche Bucket und gibt die URL zurück
export async function uploadFile(file, folder = 'uploads') {
  const ext = (file.name?.split('.').pop() || 'jpg').toLowerCase()
  const path = `${folder}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from('public-files').upload(path, file, { contentType: file.type })
  if (error) throw error
  return supabase.storage.from('public-files').getPublicUrl(path).data.publicUrl
}
