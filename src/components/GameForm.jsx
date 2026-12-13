// Formular für neue und bestehende Spiele (Termin, Ergebnisse, Internationaler Pokal)
import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Calendar, Home, MapPin, Plane, Save, Shield, Swords, Trophy, UserPlus, X } from 'lucide-react'
import { db } from '../lib/db'
import { COMPETITIONS, HOME_LOCATION } from '../lib/constants'
import { computeTotals, emptyResult, nationTotal } from '../lib/gameCalc'
import { allSeasons, currentSeason, seasonForDate, today } from '../lib/season'
import { useAutosave } from '../lib/useAutosave'
import { MatchResultCard, TeamResultCard } from './GameResults'
import { NationsEditor } from './Nations'
import PlayerResultInput from './PlayerResultInput'
import ScanReport from './ScanReport'
import { Button, Card, CardContent, CardHeader, CardTitle, Checkbox, Input, Label, SaveStatus, Select, cn } from './ui'

const newKey = (p) => `${p}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
const snapshot = (form, results, participants) =>
  JSON.stringify({ g: form, r: Object.values(results || {}), p: (participants || []).map(({ key, ...rest }) => rest) })

export default function GameForm({ game, onSave, onCancel, isLoading, defaultSeason, onAutosave }) {
  const [form, setForm] = useState({
    date: today(), opponent: '', location: HOME_LOCATION, competition: 'meisterschaft', home_away: 'heim',
    opponent_total: 0, season: defaultSeason || currentSeason(), exclude_from_penalties: false, kegel_only: false,
  })
  const [selected, setSelected] = useState([]) // [{key, id, name, isGuest}]
  const [results, setResults] = useState({}) // key -> Ergebnis
  const [playerCount, setPlayerCount] = useState(6)
  const [guestName, setGuestName] = useState('')
  const [participants, setParticipants] = useState([])
  const lastSnapshot = useRef(snapshot(form, results, participants))

  const { data: players = [] } = useQuery({ queryKey: ['players'], queryFn: () => db.Player.list() })
  const { data: opponents = [] } = useQuery({ queryKey: ['opponents'], queryFn: () => db.Opponent.list('name') })

  // Bestehendes Spiel laden
  useEffect(() => {
    if (!game) return
    const f = {
      date: game.date || today(), opponent: game.opponent || '', location: game.location || '',
      competition: game.competition || 'meisterschaft', home_away: game.home_away || 'heim',
      opponent_total: Number(game.opponent_total) || 0, season: game.season || defaultSeason || currentSeason(),
      exclude_from_penalties: !!game.exclude_from_penalties, kegel_only: !!game.kegel_only,
    }
    setForm(f)
    if (game.competition === 'vorbereitung' && game.player_results?.length === 8) setPlayerCount(8)
    const res = {}
    let sel = []
    if (game.player_results?.length) {
      sel = game.player_results.map((r) => ({ key: newKey(r.player_id || 'guest'), id: r.player_id || '', name: r.player_name, isGuest: !r.player_id }))
      game.player_results.forEach((r, i) => { res[sel[i].key] = { ...r } })
      setSelected(sel)
      setResults(res)
    }
    let parts = []
    if (game.competition === 'internationaler_pokal' && game.participants?.length) {
      parts = game.participants.map((p, i) => ({ key: p.key || `p-${i}`, country: p.country || '', club: p.club || '', total: p.total || 0, is_us: !!p.is_us, players: Array.isArray(p.players) ? p.players : [] }))
      setParticipants(parts)
    }
    lastSnapshot.current = snapshot(f, res, parts)
  }, [game])

  const isPrep = form.competition === 'vorbereitung'
  const isIntl = form.competition === 'internationaler_pokal'
  const isWorld = form.competition === 'welt_europa_nbc_pokal'
  const maxPlayers = isPrep ? playerCount : 6
  const totals = useMemo(() => computeTotals(Object.values(results), form.opponent_total, playerCount), [results, form.opponent_total, playerCount])

  // Nur Spieler, die am Spieltag Mitglied sind
  const eligible = useMemo(() => players.filter((p) => {
    if (p.is_non_player) return false
    if (!form.date) return true
    return (!p.member_since || p.member_since <= form.date) && (!p.member_until || p.member_until >= form.date)
  }).sort((a, b) => a.name.localeCompare(b.name, 'de')), [players, form.date])

  const keepOnly = (list) => {
    setSelected(list)
    setResults((r) => Object.fromEntries(list.filter((s) => r[s.key]).map((s) => [s.key, r[s.key]])))
  }

  useEffect(() => {
    if (!players.length) return
    const ids = new Set(eligible.map((p) => p.id))
    const keep = selected.filter((s) => s.isGuest || (s.id && ids.has(s.id)))
    if (keep.length !== selected.length) keepOnly(keep)
  }, [eligible])

  useEffect(() => { if (selected.length > maxPlayers) keepOnly(selected.slice(0, maxPlayers)) }, [maxPlayers])

  useEffect(() => {
    if (isIntl && !participants.some((p) => p.is_us)) {
      setParticipants([{ key: 'us-seed', country: 'Deutschland', club: '', total: 0, is_us: true, players: [] }])
    }
  }, [isIntl, participants])

  const addPlayer = (p) => {
    if (selected.length >= maxPlayers) return
    const key = newKey(p.id || 'guest')
    setSelected((s) => [...s, { key, id: p.id || '', name: p.name, isGuest: false }])
    setResults((r) => ({ ...r, [key]: emptyResult(p.id, p.name) }))
  }
  const addGuest = (name, gesamt) => {
    const n = (name || '').trim()
    if (!n || selected.length >= maxPlayers) return
    const key = newKey('guest')
    setSelected((s) => [...s, { key, id: '', name: n, isGuest: true }])
    setResults((r) => ({ ...r, [key]: { ...emptyResult('', n), ...(gesamt !== undefined ? { gesamt: gesamt === '' || isNaN(gesamt) ? 0 : parseFloat(gesamt) } : {}) } }))
  }
  const removeKey = (key) => {
    setSelected((s) => s.filter((x) => x.key !== key))
    setResults((r) => { const c = { ...r }; delete c[key]; return c })
  }
  const togglePlayer = (p) => {
    if (isPrep) return addPlayer(p) // Vorbereitung: Spieler dürfen mehrfach antreten
    const existing = selected.find((s) => s.id === p.id)
    existing ? removeKey(existing.key) : addPlayer(p)
  }

  // Ergebnis aus dem Foto übernehmen
  const onExtracted = (list, opponentName, opponentTotal, gameDate, isHome) => {
    if (gameDate) setForm((f) => ({ ...f, date: gameDate, season: seasonForDate(gameDate) }))
    if (isHome !== undefined && isHome !== null) {
      const ha = isHome ? 'heim' : 'auswaerts'
      setForm((f) => ({ ...f, home_away: ha, location: ha === 'heim' ? HOME_LOCATION : f.location }))
    }
    let found = false
    if (opponentName) {
      const o = opponents.find((x) => x.name.toLowerCase().includes(opponentName.toLowerCase()) || opponentName.toLowerCase().includes(x.name.toLowerCase()))
      if (o) { found = true; setForm((f) => ({ ...f, opponent: o.name, location: f.home_away === 'auswaerts' ? o.location : f.location })) }
      else setForm((f) => ({ ...f, opponent: '' }))
    }
    if (opponentTotal) setForm((f) => ({ ...f, opponent_total: opponentTotal }))
    const sel = [], res = {}
    for (const e of list) {
      const p = players.find((x) => x.name.toLowerCase().includes(e.name.toLowerCase()) || e.name.toLowerCase().includes(x.name.toLowerCase()))
      if (!p) continue
      const key = newKey(p.id)
      sel.push({ key, id: p.id, name: p.name, isGuest: false })
      res[key] = { ...emptyResult(p.id, p.name), ...Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'name').map(([k, v]) => [k, v || 0])) }
    }
    setSelected(sel)
    setResults(res)
    if (opponentName && !found) alert(`Hinweis: Gegner "${opponentName}" ist noch nicht angelegt. Bitte unter "Gegner" hinzufügen.`)
  }

  // Internationaler Pokal: unsere Spieler in der "Wir"-Karte
  const ourPlayers = useMemo(() => selected.map((s, i) => ({ key: s.key, name: s.name || (s.isGuest ? `Gast ${i + 1}` : `Spieler ${i + 1}`), gesamt: results[s.key]?.gesamt })), [selected, results])
  const onOurPlayerChange = (key, patch) => {
    if (patch.name !== undefined) setSelected((s) => s.map((x) => (x.key === key ? { ...x, name: patch.name } : x)))
    setResults((r) => (r[key] ? { ...r, [key]: { ...r[key], ...(patch.gesamt !== undefined ? { gesamt: patch.gesamt } : {}), ...(patch.name !== undefined ? { player_name: patch.name } : {}) } } : r))
  }
  const placement = useMemo(() => {
    if (!isIntl) return null
    const ours = totals.total_gesamt || 0
    return participants.filter((p) => !p.is_us && nationTotal(p, ours) > ours).length + 1
  }, [isIntl, participants, totals.total_gesamt])
  const withNationTotals = () => participants.map((p) => ({ ...p, total: nationTotal(p, totals.total_gesamt || 0) }))

  const isComplete = selected.length === maxPlayers
  const kegelTotals = () => ({
    total_gesamt: totals.total_gesamt, total_volle: totals.total_volle, total_abraeumen: totals.total_abraeumen,
    total_fehlwurf: totals.total_fehlwurf, total_neuner: totals.total_neuner, total_bahnen_unter_140: totals.total_bahnen_unter_140,
  })

  const save = (finish = false) => {
    const player_results = Object.values(results)
    if (isIntl) {
      onSave(finish
        ? { ...form, opponent: '', opponent_total: 0, status: 'gespielt', player_results, ...totals, result: null, opponent_satzpunkte: 0, opponent_mannschaftspunkte: 0, participants: withNationTotals(), placement }
        : { ...form, opponent: '', opponent_total: 0, status: 'geplant', player_results, ...kegelTotals(), participants: withNationTotals(), placement: null })
      return
    }
    if (isComplete) onSave({ ...form, status: 'gespielt', player_results, ...totals, ...(game?.details_missing ? { details_missing: false } : {}) })
    else onSave({ ...form, status: 'geplant', player_results: [] })
  }

  // Automatisches Zwischenspeichern
  const autosaveRef = useRef(null)
  autosaveRef.current = async () => {
    if (!onAutosave) return
    const status = game?.status || 'geplant'
    const player_results = Object.values(results)
    if (isIntl) {
      await onAutosave({ ...form, status, player_results, ...kegelTotals(), participants: withNationTotals(), placement: status === 'gespielt' ? placement : null, opponent: '', opponent_total: 0 })
    } else {
      const { result, opponent_satzpunkte, opponent_mannschaftspunkte, ...rest } = totals
      await onAutosave({ ...form, status, player_results, ...rest, ...(game?.details_missing ? { details_missing: true } : {}) })
    }
  }
  const { schedule, status: autosaveStatus } = useAutosave(() => autosaveRef.current(), { enabled: !!onAutosave })
  useEffect(() => {
    if (!onAutosave) return
    const s = snapshot(form, results, participants)
    if (s !== lastSnapshot.current) { lastSnapshot.current = s; schedule() }
  }, [form, results, participants])

  const opponentOptions = opponents.map((o) => ({ value: o.name, label: o.name }))
  if (form.opponent && !opponents.some((o) => o.name === form.opponent)) opponentOptions.unshift({ value: form.opponent, label: form.opponent })

  return (
    <div className="space-y-6">
      <ScanReport onDataExtracted={onExtracted} />

      <Card>
        <CardHeader><CardTitle>Spieldetails</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <Label><Calendar className="h-4 w-4" />Datum</Label>
              <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value, season: seasonForDate(e.target.value) })} />
            </div>
            <div>
              <Label><Calendar className="h-4 w-4" />Saison</Label>
              <Select value={form.season} onChange={(v) => setForm({ ...form, season: v })} options={allSeasons()} />
            </div>
            {!isIntl && (
              <div>
                <Label><Shield className="h-4 w-4" />Gegner</Label>
                {isWorld
                  ? <Input value={form.opponent} onChange={(e) => setForm({ ...form, opponent: e.target.value })} placeholder="Gegner manuell eingeben" />
                  : <Select value={form.opponent} placeholder="Gegner auswählen" options={opponentOptions}
                      onChange={(v) => { const o = opponents.find((x) => x.name === v); setForm({ ...form, opponent: v, location: form.home_away === 'auswaerts' ? o?.location || '' : HOME_LOCATION }) }} />}
              </div>
            )}
            <div>
              <Label><MapPin className="h-4 w-4" />Spielort</Label>
              <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Spielort / Kegelbahn" readOnly={!isIntl && !isWorld} />
            </div>
            <div>
              <Label><Trophy className="h-4 w-4" />Wettbewerb</Label>
              <Select value={form.competition} onChange={(v) => setForm({ ...form, competition: v })} options={Object.entries(COMPETITIONS).map(([value, c]) => ({ value, label: c.label }))} />
            </div>
            <div>
              <Label>Heim / Auswärts</Label>
              <div className="grid grid-cols-2 gap-2">
                <Button variant={form.home_away === 'heim' ? 'primary' : 'outline'} className="justify-center"
                  onClick={() => setForm({ ...form, home_away: 'heim', ...(isIntl || isWorld ? {} : { location: HOME_LOCATION }) })}><Home className="h-4 w-4" />Heim</Button>
                <Button variant={form.home_away === 'auswaerts' ? 'primary' : 'outline'} className="justify-center"
                  onClick={() => { const o = opponents.find((x) => x.name === form.opponent); setForm({ ...form, home_away: 'auswaerts', ...(isIntl || isWorld ? {} : { location: o?.location || '' }) }) }}><Plane className="h-4 w-4" />Auswärts</Button>
              </div>
            </div>
            {!isIntl && (
              <div>
                <Label><Swords className="h-4 w-4" />Gegner Gesamtholz</Label>
                <Input type="number" value={form.opponent_total || ''} placeholder="z.B. 3200" onChange={(e) => setForm({ ...form, opponent_total: parseInt(e.target.value) || 0 })} />
              </div>
            )}
          </div>

          {isIntl && (
            <div className="space-y-2">
              <Label>Teilnehmende Nationen</Label>
              <NationsEditor participants={participants} ourTotal={totals.total_gesamt || 0} ourPlayers={ourPlayers} onChange={setParticipants}
                onOurPlayerChange={onOurPlayerChange} onOurPlayerAdd={addGuest} onOurPlayerRemove={removeKey} />
              {selected.length > 0 && participants.length > 1 && placement && (
                <p className="text-sm">Erspielter Platz: <span className="font-bold text-indigo-700">Platz {placement}</span> von {participants.length} Nationen</p>
              )}
            </div>
          )}

          <div className="space-y-2 border-t border-slate-100 pt-4">
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.exclude_from_penalties} onChange={(v) => setForm({ ...form, exclude_from_penalties: v })} />Dieses Spiel nicht zu Strafen rechnen</label>
            {form.competition === 'pokal' && (
              <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.kegel_only} onChange={(v) => setForm({ ...form, kegel_only: v })} />Nur Kegel (keine Satz-/Mannschaftspunkte)</label>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="justify-between"><span>Spieler auswählen</span><span className="text-sm font-normal text-slate-500">{selected.length}/{maxPlayers} ausgewählt</span></CardTitle>
          <p className="text-sm text-slate-500">Noch keine Ergebnisse? Speichere den Termin einfach ohne Spielerauswahl und trage den Spielbericht später nach.</p>
          {isPrep && (
            <div className="mt-2 flex items-center gap-2 text-sm">
              <span>Spieleranzahl:</span>
              {[6, 8].map((n) => <Button key={n} size="sm" variant={playerCount === n ? 'primary' : 'outline'} onClick={() => setPlayerCount(n)}>{n} Spieler</Button>)}
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          {isPrep && (
            <div className="flex gap-2">
              <Input value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="Gastspieler (Name eingeben)"
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addGuest(guestName); setGuestName('') } }} />
              <Button size="sm" disabled={selected.length >= maxPlayers || !guestName.trim()} onClick={() => { addGuest(guestName); setGuestName('') }}><UserPlus className="h-4 w-4" />Gast hinzufügen</Button>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
            {eligible.map((p) => {
              const count = selected.filter((s) => s.id === p.id).length
              const full = selected.length >= maxPlayers
              const disabled = isPrep ? full : full && !count
              return (
                <div key={p.id} onClick={() => !disabled && togglePlayer(p)}
                  className={cn('flex cursor-pointer items-center gap-2 rounded-xl border p-3 transition', count ? 'border-emerald-400 bg-emerald-50' : 'border-slate-200 bg-white hover:border-slate-300', disabled && 'cursor-not-allowed opacity-50')}>
                  <Checkbox checked={count > 0} />
                  <span className="text-sm font-medium">{p.name}</span>
                  {isPrep && count > 0 && <span className="ml-auto text-xs text-emerald-700">x{count}</span>}
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {selected.length > 0 && (
        <>
          <h2 className="text-xl font-bold text-slate-800">Ergebnisse eintragen</h2>
          <div className="space-y-4">
            {selected.map((s) => (
              <div key={s.key} className="relative">
                {isPrep && <Button variant="ghost" size="icon" className="absolute right-2 top-2 z-10" onClick={() => removeKey(s.key)}><X className="h-4 w-4" /></Button>}
                <PlayerResultInput player={s} result={results[s.key] || {}} onChange={(r) => setResults((x) => ({ ...x, [s.key]: r }))}
                  allPlayers={eligible} selectedPlayerIds={selected.map((x) => x.id)} kegelOnly={form.kegel_only || isIntl} />
              </div>
            ))}
          </div>
          <TeamResultCard playerResults={Object.values(results)} hidePoints={isIntl} />
          {!isIntl && (
            <MatchResultCard totalGesamt={totals.total_gesamt} opponentTotal={form.opponent_total} totalSatzpunkte={totals.total_satzpunkte}
              totalMannschaftspunkte={totals.total_mannschaftspunkte} opponentSatzpunkte={totals.opponent_satzpunkte}
              opponentMannschaftspunkte={totals.opponent_mannschaftspunkte} result={form.opponent_total > 0 ? totals.result : null} />
          )}
        </>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3">
        {onAutosave && <SaveStatus status={autosaveStatus} />}
        <Button variant="outline" onClick={onCancel}>Abbrechen</Button>
        {isIntl ? (
          <>
            <Button variant="outline" disabled={isLoading} onClick={() => save(false)}><Save className="h-4 w-4" />{isLoading ? 'Speichern...' : 'Zwischenspeichern'}</Button>
            <Button variant="primary" disabled={isLoading} onClick={() => save(true)}><Trophy className="h-4 w-4" />{isLoading ? 'Abschließen...' : 'Bewerb abschließen'}</Button>
          </>
        ) : (
          <Button variant="primary" disabled={(selected.length > 0 && selected.length < maxPlayers) || isLoading} onClick={() => save()}>
            <Save className="h-4 w-4" />{isLoading ? 'Speichern...' : isComplete ? 'Spielbericht speichern' : 'Termin speichern'}
          </Button>
        )}
      </div>
    </div>
  )
}
