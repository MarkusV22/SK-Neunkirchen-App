import { STAT_FIELDS } from './constants'

export const emptyResult = (player_id, player_name) => ({
  player_id, player_name,
  volle: 0, abraeumen: 0, gesamt: 0, fehlwurf: 0, neuner: 0,
  satzpunkte: 0, mannschaftspunkte: 0, bahnen_unter_140: 0,
})

// Summe aller Spieler inkl. eingewechselter Spieler
export function sumResults(results) {
  const t = Object.fromEntries(STAT_FIELDS.map((f) => [f, 0]))
  for (const r of results) {
    for (const f of STAT_FIELDS) t[f] += (r[f] || 0) + (r.substitution_result?.[f] || 0)
  }
  return t
}

// Mannschaftsergebnis wie in der alten App:
// 24 Satzpunkte gesamt, MP der Spieler + 2 MP für das höhere Gesamtholz
export function computeTotals(results, opponentTotal, playerCount = 6) {
  const s = sumResults(results)
  const oppSP = 24 - s.satzpunkte
  const oppMPPlayers = playerCount - s.mannschaftspunkte
  let ourBonus = 0, oppBonus = 0
  if (opponentTotal > 0 && playerCount !== 8) {
    if (s.gesamt > opponentTotal) ourBonus = 2
    else if (s.gesamt < opponentTotal) oppBonus = 2
    else { ourBonus = 1; oppBonus = 1 }
  }
  const ourMP = s.mannschaftspunkte + ourBonus
  const oppMP = oppMPPlayers + oppBonus
  return {
    total_volle: s.volle,
    total_abraeumen: s.abraeumen,
    total_gesamt: s.gesamt,
    total_fehlwurf: s.fehlwurf,
    total_neuner: s.neuner,
    total_satzpunkte: s.satzpunkte,
    total_mannschaftspunkte: ourMP,
    total_bahnen_unter_140: s.bahnen_unter_140,
    opponent_satzpunkte: oppSP,
    opponent_mannschaftspunkte: oppMP,
    result: ourMP > oppMP ? 'win' : ourMP < oppMP ? 'loss' : 'draw',
  }
}

// Internationaler Pokal: Gesamtholz und Anzahl gewerteter Spieler je Nation
const num = (v) => (v === '' || v === null || v === undefined || isNaN(v) ? 0 : parseFloat(v))
const hasValue = (v) => v !== '' && v !== null && v !== undefined && !isNaN(v)
export const nationTotal = (n, ourTotal) => (n.is_us ? ourTotal || 0 : (n.players || []).reduce((a, p) => a + num(p.gesamt), 0))
export const nationCount = (n, ourCount) => (n.is_us ? ourCount || 0 : (n.players || []).filter((p) => hasValue(p.gesamt)).length)
export const countPlayed = (players) => players.filter((p) => hasValue(p.gesamt)).length
export const sumGesamt = (players) => players.reduce((a, p) => a + num(p.gesamt), 0)

// Aggregierte Mannschaftswerte über mehrere Spiele (Mannschaftsübersicht)
export function teamStats(games) {
  const keys = ['volle', 'abraeumen', 'gesamt', 'fehlwurf', 'neuner', 'satzpunkte', 'mannschaftspunkte', 'bahnen_unter_140']
  const t = { wins: 0, draws: 0, losses: 0 }
  keys.forEach((k) => (t[k] = 0))
  for (const g of games) {
    keys.forEach((k) => (t[k] += Number(g[`total_${k}`]) || 0))
    if (g.result === 'win') t.wins++
    if (g.result === 'draw') t.draws++
    if (g.result === 'loss') t.losses++
  }
  const n = games.length
  const avg = (k, d = 0) => (n ? Math.round((t[k] / n) * 10 ** d) / 10 ** d : 0)
  return {
    games: n, ...t,
    avg_volle: avg('volle'), avg_abraeumen: avg('abraeumen'), avg_gesamt: avg('gesamt'),
    avg_fehlwurf: avg('fehlwurf', 1), avg_neuner: avg('neuner', 1), avg_satzpunkte: avg('satzpunkte', 1),
    avg_mannschaftspunkte: avg('mannschaftspunkte', 1), avg_bahnen_unter_140: avg('bahnen_unter_140', 1),
  }
}

// Spielerstatistik: Teilspiele bei Einwechslung anteilig (Wurf x von 120)
export function playerStats(players, games) {
  const map = {}
  for (const p of players) {
    map[p.id] = {
      player: p, games: 0, gameShares: 0, gamesWithMP: 0, gameSharesWithMP: 0,
      totals: Object.fromEntries(STAT_FIELDS.map((f) => [f, 0])), averages: {},
    }
  }
  const add = (id, share, result, kegelOnly) => {
    const s = map[id]
    if (!s) return
    s.games++
    s.gameShares += share
    if (!kegelOnly) { s.gamesWithMP++; s.gameSharesWithMP += share }
    for (const f of STAT_FIELDS) s.totals[f] += result[f] || 0
  }
  for (const g of games) {
    for (const r of g.player_results || []) {
      if (!map[r.player_id]) continue
      const share = r.substitution_from && r.substitution_from < 120 ? r.substitution_from / 120 : 1
      add(r.player_id, share, r, g.kegel_only)
      if (r.substitution_player_id && r.substitution_result) {
        add(r.substitution_player_id, (120 - (r.substitution_to || 1) + 1) / 120, r.substitution_result, g.kegel_only)
      }
    }
  }
  for (const s of Object.values(map)) {
    if (s.gameShares > 0) {
      for (const f of STAT_FIELDS) {
        const div = (f === 'mannschaftspunkte' && s.gameSharesWithMP) || s.gameShares
        s.averages[f] = Math.round((s.totals[f] / div) * 10) / 10
      }
    } else s.averages = { ...s.totals }
  }
  return map
}
