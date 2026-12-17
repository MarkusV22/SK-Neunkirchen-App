// Automatische Strafen nach einem gespielten Spiel und Verrechnung mit Einzahlungen
import { db } from './db'

export const DEFAULT_PENALTY_SETTINGS = {
  fehlwurf_amount: 3,
  bahn_unter_140_amount: 2,
  keine_100_neuner_amount: 3,
  keine_100_neuner_threshold: 100,
}

export async function settingsForSeason(season) {
  const all = await db.PenaltySettings.list()
  const s = all.find((x) => x.season === season) || {}
  return {
    fehlwurf_amount: Number(s.fehlwurf_amount ?? DEFAULT_PENALTY_SETTINGS.fehlwurf_amount),
    bahn_unter_140_amount: Number(s.bahn_unter_140_amount ?? DEFAULT_PENALTY_SETTINGS.bahn_unter_140_amount),
    keine_100_neuner_amount: Number(s.keine_100_neuner_amount ?? DEFAULT_PENALTY_SETTINGS.keine_100_neuner_amount),
    keine_100_neuner_threshold: Number(s.keine_100_neuner_threshold ?? DEFAULT_PENALTY_SETTINGS.keine_100_neuner_threshold),
  }
}

// Alle automatischen (nicht manuellen) Strafen eines Spiels löschen
export async function deleteAutoPenalties(gameId) {
  const list = await db.Penalty.filter({ game_id: gameId })
  for (const p of list) if (p.type !== 'manuell') await db.Penalty.delete(p.id)
}

// Spieler, der am Spieltag Mitglied der Mannschaft ist (Ein-/Austrittsdatum, kein Nicht-Spieler)
export const isMemberOn = (p, date) => !p.is_non_player && p.active !== false
  && (!date || ((!p.member_since || p.member_since <= date) && (!p.member_until || p.member_until >= date)))

export async function buildPenalties(gameId, game, players) {
  const s = await settingsForSeason(game.season)
  const out = []
  const base = { game_id: gameId, date: game.date }
  const push = (id, name, r, suffix = '') => {
    if (r.fehlwurf > 0) out.push({ ...base, player_id: id, player_name: name, type: 'fehlwurf', amount: r.fehlwurf * s.fehlwurf_amount, description: `${r.fehlwurf} Fehlwürfe${suffix}` })
    if (r.bahnen_unter_140 > 0) out.push({ ...base, player_id: id, player_name: name, type: 'bahn_unter_140', amount: r.bahnen_unter_140 * s.bahn_unter_140_amount, description: `${r.bahnen_unter_140} Bahnen unter 140${suffix}` })
  }
  for (const r of game.player_results || []) {
    if (!r.player_id) continue // Gastspieler bekommen keine Strafen
    push(r.player_id, r.player_name, r)
    if (r.substitution_player_id && r.substitution_result) {
      push(r.substitution_player_id, r.substitution_player_name, r.substitution_result, ' (eingewechselt)')
    }
  }
  // Mannschaft unter der Neuner-Schwelle: jeder aktive Spieler zahlt (Ergänzungsspieler nicht).
  // Bei ÖSKB-Importen fehlen die 9er noch, dann erst nach dem Ergänzen.
  if (!game.details_missing && (game.total_neuner || 0) < s.keine_100_neuner_threshold) {
    for (const p of players) {
      if (p.is_substitute || !isMemberOn(p, game.date)) continue
      out.push({ ...base, player_id: p.id, player_name: p.name, type: 'keine_100_neuner', amount: s.keine_100_neuner_amount, description: `Mannschaft unter ${s.keine_100_neuner_threshold} Neuner (${game.total_neuner})` })
    }
  }
  return out
}

// Einzahlungen eines Spielers der Reihe nach (älteste zuerst) mit Strafen verrechnen
export async function rebalancePlayer(playerId) {
  const penalties = (await db.Penalty.filter({ player_id: playerId })).sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0))
  const payments = await db.Payment.filter({ player_id: playerId })
  let credit = payments.reduce((a, p) => a + (p.amount || 0), 0)
  for (const p of penalties) {
    if (credit >= p.amount) {
      if (!p.paid) await db.Penalty.update(p.id, { paid: true })
      credit -= p.amount
    } else if (p.paid) {
      await db.Penalty.update(p.id, { paid: false })
    }
  }
  await db.Player.update(playerId, { balance: Math.round(credit * 100) / 100 })
}

// Nach dem Speichern eines Spiels: alte Auto-Strafen ersetzen und Guthaben verrechnen
export async function applyGamePenalties(gameId, game, players) {
  await deleteAutoPenalties(gameId)
  if (game.status !== 'gespielt' || game.exclude_from_penalties) return
  const list = await buildPenalties(gameId, game, players)
  if (list.length === 0) return
  await db.Penalty.bulkCreate(list)
  const withCredit = [...new Set(list.map((p) => p.player_id))].filter((id) => (players.find((p) => p.id === id)?.balance || 0) > 0)
  for (const id of withCredit) await rebalancePlayer(id)
}
