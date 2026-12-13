// Import aus dem ÖSKB-Ergebnisdienst (https://www.oeskb.at/app/#/Ergebnisdienst).
// Der Ergebnisdienst ist öffentlich und liest seine Daten aus Firestore
// (Projekt "oeskb-app"); wir lesen dieselben Dokumente über die REST-API:
//   saisonen/<lvId>_<ligaId>_<JJJJ>_<JJJJ>  Spielplan einer Liga (Feld "spiele")
//   spiele/<id>                              vollständiger Spielbericht
// Im Spielbericht stehen pro Spieler Fehlwürfe, die 4 Bahnen, Kegel, SP und MP.
// Volle, Abräumen und 9er gibt es dort nicht: importierte Spiele werden mit
// details_missing markiert, bis sie im Formular ergänzt sind.
import { db } from './db'
import { HOME_LOCATION } from './constants'
import { computeTotals, emptyResult } from './gameCalc'
import { seasonForDate } from './season'

const BASE = 'https://firestore.googleapis.com/v1/projects/oeskb-app/databases/(default)/documents'
export const VEREINS_NR = '13117' // SK FWT-Composites Neunkirchen

// Ligen der 1. Herrenmannschaft (lvId 1 = Nationale Ligen)
export const LEAGUES = [
  { id: '1_6', label: 'Superliga Herren', competition: 'meisterschaft' },
  { id: '1_22', label: 'MS Cup Herren', competition: 'pokal' },
]

// Firestore-REST-Werte in normale JS-Werte umwandeln
function value(v) {
  if (!v) return null
  if ('mapValue' in v) return fields(v.mapValue.fields)
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(value)
  if ('integerValue' in v) return Number(v.integerValue)
  if ('doubleValue' in v) return Number(v.doubleValue)
  if ('nullValue' in v) return null
  return Object.values(v)[0]
}
const fields = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, value(v)]))

async function getDoc(path) {
  const res = await fetch(`${BASE}/${path}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`ÖSKB nicht erreichbar (${res.status})`)
  return fields((await res.json()).fields)
}

// Namen vergleichbar machen: "SCHWARZER Roland" == "Roland Schwarzer", "Hueseyin" == "Hüseyin"
export const normalize = (s) => (s || '').toLowerCase()
  .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
const tokens = (s) => normalize(s).split(/[^a-z]+/).filter(Boolean)
export function sameName(a, b) {
  const ta = tokens(a), tb = tokens(b)
  if (!ta.length || !tb.length) return false
  const [small, big] = ta.length <= tb.length ? [ta, tb] : [tb, ta]
  return small.every((t) => big.includes(t))
}
const sameTeam = (a, b) => normalize(a).replace(/[^a-z0-9]/g, '') === normalize(b).replace(/[^a-z0-9]/g, '')

const num = (v) => Number(String(v ?? 0).replace(',', '.')) || 0
const passName = (s) => (s || '').split(' / ').pop().trim() // "131239 / SCHWARZER Roland"
const isOurs = (side) => (side || '').startsWith(`${VEREINS_NR}_`)
const confirmed = (s) => (s.vereine?.heim || '').endsWith('_confirmed') && (s.vereine?.gast || '').endsWith('_confirmed')

// Alle Spiele unserer Mannschaft in der Saison (Format "2026/2027"), gespielte und kommende
export async function listOeskbGames(season) {
  const year = season.replace('/', '_')
  const out = []
  for (const league of LEAGUES) {
    const saison = await getDoc(`saisonen/${league.id}_${year}`)
    // Unsere Mannschaft(en) in der Liga: teams[teamId] mit lvId + vereinsNr = 13117
    const teamIds = Object.entries(saison?.teams || {})
      .filter(([, t]) => `${t.lvId}${t.vereinsNr}` === VEREINS_NR).map(([tid]) => String(tid))
    for (const [id, s] of Object.entries(saison?.spiele || {})) {
      const home = isOurs(s.vereine?.heim) || teamIds.includes(String(s.heim?.teamId))
      if (!home && !isOurs(s.vereine?.gast) && !teamIds.includes(String(s.gast?.teamId))) continue
      out.push({
        id, league, home, date: s.infos?.datum, time: s.infos?.uhrzeit || '',
        confirmed: confirmed(s), bahn: s.infos?.bahn || '',
        opponent: (home ? s.gast : s.heim)?.teamName || '',
        ours: (home ? s.heim : s.gast)?.result?.kegel || 0,
        theirs: (home ? s.gast : s.heim)?.result?.kegel || 0,
      })
    }
  }
  return out.sort((a, b) => (a.date || '').localeCompare(b.date || ''))
}

// Spielbericht in ein Spiel der App umwandeln
export function mapGame(spiel, entry, players, opponents) {
  const side = entry.home ? 'heim' : 'gast'
  const findPlayer = (name) => players.find((p) => sameName(p.name, name))
  const ersatz = Object.values(spiel[side]?.ersatzSpieler || {}).filter((e) => e.id)
  const unmatched = []
  let substitutions = false

  const results = Object.keys(spiel.partien || {}).sort((a, b) => a - b).map((nr) => {
    const row = spiel.partien[nr][side]
    // "vor Einspielzeit" eingetauscht: der Ersatzspieler hat die ganze Partie gespielt
    const vor = ersatz.find((e) => e.eintauschVorFuer && e.eintauschVorFuer === row.spieler?.id)
    const name = passName(vor ? vor.name : row.spieler?.name)
    const p = findPlayer(name)
    if (!p) unmatched.push(name)
    const bahnen = Object.values(row.input || {}).map(num)
    const r = {
      ...emptyResult(p?.id || '', p?.name || name),
      gesamt: num(row.kegel),
      fehlwurf: num(row.fehlwuerfe),
      satzpunkte: num(row.sp),
      mannschaftspunkte: num(row.mp),
      bahnen_unter_140: bahnen.filter((k) => k > 0 && k < 140).length,
      substitution_from: null, substitution_to: null, substitution_result: null,
      substitution_player_id: null, substitution_player_name: null,
    }
    // Wechsel während des Spiels: der Bericht hat nur die Summe beider Spieler,
    // die Aufteilung muss im Formular nachgetragen werden.
    const sub = ersatz.find((e) => e.eintauschFuer && e.eintauschFuer === row.spieler?.id && num(e.abWurf) > 0)
    if (sub) {
      substitutions = true
      const sp = findPlayer(passName(sub.name))
      Object.assign(r, {
        substitution_from: num(sub.abWurf) - 1, substitution_to: num(sub.abWurf),
        substitution_player_id: sp?.id || null, substitution_player_name: sp?.name || passName(sub.name),
        substitution_result: { volle: 0, abraeumen: 0, gesamt: 0, fehlwurf: 0, neuner: 0, satzpunkte: 0, mannschaftspunkte: 0, bahnen_unter_140: 0 },
      })
    }
    return r
  })

  const oppName = entry.opponent
  const opponent = opponents.find((o) => sameTeam(o.name, oppName))
  const date = spiel.infos?.datum
  const game = {
    date,
    season: seasonForDate(date),
    status: 'gespielt',
    competition: entry.league.competition,
    home_away: entry.home ? 'heim' : 'auswaerts',
    opponent: opponent?.name || oppName,
    location: entry.home ? HOME_LOCATION : opponent?.location || spiel.infos?.bahn || '',
    opponent_total: num((entry.home ? spiel.gast : spiel.heim)?.result?.kegel),
    exclude_from_penalties: false,
    kegel_only: false,
    player_results: results,
    oeskb_id: entry.id,
    details_missing: true,
  }
  Object.assign(game, computeTotals(results, game.opponent_total, 6))
  return { game, unmatched, substitutions, newOpponent: opponent ? null : { name: oppName, location: spiel.infos?.bahn || '' } }
}

// Bestehendes Spiel am selben Tag gegen denselben Gegner (manuell eingetragen)
export const matchExisting = (entry, games) => games.find((g) => !g.oeskb_id && g.date === entry.date
  && (sameTeam(g.opponent, entry.opponent) || sameName(g.opponent, entry.opponent)))

async function ensureOpponent(entry, opponents) {
  const found = opponents.find((o) => sameTeam(o.name, entry.opponent))
  if (found) return found
  const o = await db.Opponent.create({ name: entry.opponent, location: entry.bahn || '' })
  opponents.push(o)
  return o
}

// Kommendes (noch nicht bestätigtes) Spiel als "geplant" eintragen oder Termin aktualisieren
async function planGame(entry, { games, opponents }) {
  const linked = games.find((g) => g.oeskb_id === entry.id)
  const season = seasonForDate(entry.date)
  if (linked) {
    if (linked.status !== 'geplant' || linked.date === entry.date) return null
    await db.Game.update(linked.id, { date: entry.date, season }) // Spiel wurde verlegt
    return { action: 'moved', gameId: linked.id }
  }
  const existing = matchExisting(entry, games)
  if (existing) {
    await db.Game.update(existing.id, { oeskb_id: entry.id })
    return { action: 'linked', gameId: existing.id }
  }
  const o = await ensureOpponent(entry, opponents)
  const saved = await db.Game.create({
    date: entry.date, season, status: 'geplant', competition: entry.league.competition,
    home_away: entry.home ? 'heim' : 'auswaerts', opponent: o.name,
    location: entry.home ? HOME_LOCATION : o.location || entry.bahn || '',
    opponent_total: 0, player_results: [], oeskb_id: entry.id,
  })
  return { action: 'planned', gameId: saved.id }
}

// Ganze Saison abgleichen: bestätigte Spiele übernehmen, kommende als "geplant" eintragen.
// Gibt pro geändertem Spiel { entry, action, gameId, unmatched?, message? } zurück.
export async function syncSeason(season, ctx) {
  const list = await listOeskbGames(season)
  const out = []
  for (const entry of list) {
    try {
      const linked = ctx.games.find((g) => g.oeskb_id === entry.id)
      let r = null
      if (entry.confirmed) {
        if (linked?.status === 'gespielt') continue
        r = await importGame(entry, { ...ctx, target: linked })
      } else {
        r = await planGame(entry, ctx)
      }
      if (r) out.push({ entry, ...r })
    } catch (e) {
      out.push({ entry, action: 'error', message: e.message })
    }
  }
  return out
}

// Ein Spiel übernehmen. Gibt { action: 'created' | 'linked' | 'filled', gameId, unmatched } zurück.
export async function importGame(entry, { games, players, opponents, applyPenalties, target }) {
  const existing = target || matchExisting(entry, games)
  // Bereits vollständig eingetragen: nur verknüpfen, nichts überschreiben
  if (existing && existing.status === 'gespielt' && (existing.player_results || []).length) {
    await db.Game.update(existing.id, { oeskb_id: entry.id })
    return { action: 'linked', gameId: existing.id, unmatched: [] }
  }
  const spiel = await getDoc(`spiele/${entry.id}`)
  if (!spiel) throw new Error(`Spielbericht ${entry.id} nicht gefunden`)
  const { game, unmatched, newOpponent } = mapGame(spiel, entry, players, opponents)
  if (newOpponent) {
    const o = await db.Opponent.create(newOpponent)
    opponents.push(o)
  }
  const saved = existing ? await db.Game.update(existing.id, game) : await db.Game.create(game)
  await applyPenalties(saved.id, game, players)
  return { action: existing ? 'filled' : 'created', gameId: saved.id, unmatched }
}
