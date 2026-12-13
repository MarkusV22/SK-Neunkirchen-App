// Internationaler Pokal: Tabelle der Nationen und Eingabe der Ergebnisse
import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, Plus, Trash2, Users } from 'lucide-react'
import { NATIONS, NATION_PLAYERS } from '../lib/constants'
import { nationCount, nationTotal } from '../lib/gameCalc'
import Flag from './Flag'
import { Button, Input, Select, cn } from './ui'

const num = (v) => (v === '' || v === null || v === undefined || isNaN(v) ? 0 : parseFloat(v))
const played = (p) => p && p.gesamt !== '' && p.gesamt !== null && p.gesamt !== undefined && !isNaN(p.gesamt)
const signed = (n) => (!n ? '0' : n > 0 ? `+${n}` : `${n}`)
let seq = 0
const newKey = (p) => `${p}-${Date.now()}-${seq++}`

export function NationsTable({ participants, ourTotal = 0, ourPlayerCount = 0, ourPlayers = [], title = 'Aktuelle Tabelle' }) {
  const [mode, setMode] = useState('platz1')
  const [after, setAfter] = useState(0)
  const rows = useMemo(() => {
    const list = (participants || []).map((n, i) => {
      let total, count
      if (after > 0) {
        const ps = (n.is_us ? ourPlayers : n.players || []).slice(0, after)
        total = ps.reduce((a, p) => a + num(p.gesamt), 0)
        count = ps.filter(played).length
      } else {
        total = nationTotal(n, ourTotal)
        count = nationCount(n, ourPlayerCount)
      }
      return { ...n, key: n.key || `n${i}`, _total: total, _count: count }
    })
    list.sort((a, b) => b._total - a._total || a._count - b._count)
    let prev = null, rank = 0
    list.forEach((r, i) => { rank = prev !== null && r._total === prev ? rank : i + 1; prev = r._total; r._rank = rank })
    return list
  }, [participants, ourTotal, ourPlayerCount, ourPlayers, after])

  const leader = rows[0]?._total ?? 0
  const fourth = rows.length >= 4 ? rows[3]._total : null

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-semibold text-slate-800">{title}{after > 0 && <span className="text-sm font-normal text-slate-500"> · nach {after} {after === 1 ? 'Spieler' : 'Spielern'}</span>}</h4>
        <div className="flex flex-wrap items-center gap-2">
          <Select className="w-44 h-8" value={String(after)} onChange={(v) => setAfter(parseInt(v, 10))}
            options={[{ value: '0', label: 'Gesamt' }, ...Array.from({ length: NATION_PLAYERS }, (_, i) => ({ value: String(i + 1), label: `nach ${i + 1} ${i ? 'Spielern' : 'Spieler'}` }))]} />
          <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs">
            {[['platz1', 'zu Platz 1'], ['platz4', 'zu Platz 4 (Finale)']].map(([k, l]) => (
              <button key={k} type="button" onClick={() => setMode(k)} className={cn('rounded-md px-2 py-1', mode === k ? 'bg-white shadow' : 'text-slate-500')}>{l}</button>
            ))}
          </div>
        </div>
      </div>
      <div className="space-y-1">
        {rows.map((r) => {
          let diff, color
          if (mode === 'platz1') { const d = r._total - leader; diff = signed(d); color = d === 0 ? 'text-emerald-700' : 'text-slate-500' }
          else if (fourth === null) { diff = '–'; color = 'text-slate-300' }
          else { const d = r._total - fourth; diff = signed(d); color = d > 0 ? 'text-emerald-700' : d < 0 ? 'text-red-600' : 'text-amber-600' }
          return (
            <div key={r.key} className={cn('flex items-center gap-3 rounded-lg px-3 py-2', r._rank <= 4 ? 'bg-emerald-50' : 'bg-slate-50', r.is_us && 'ring-2 ring-indigo-300')}>
              <span className="w-6 text-center font-bold text-slate-700">{r._rank}</span>
              <Flag country={r.country} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{r.country}</div>
                {r.club && <div className="truncate text-xs text-slate-500">{r.club}</div>}
              </div>
              {r.is_us && <span className="rounded bg-indigo-600 px-1.5 py-0.5 text-xs text-white">Wir</span>}
              <span className="text-xs text-slate-500">{r._count}/{NATION_PLAYERS}</span>
              <span className="w-14 text-right font-bold">{r._total}</span>
              <span className={cn('w-14 text-right text-sm font-medium', color)}>{diff}</span>
            </div>
          )
        })}
      </div>
      <p className="mt-3 text-xs text-slate-500">
        {after > 0 ? `Zwischenstand nach ${after} ${after === 1 ? 'Spieler' : 'Spielern'} je Nation.`
          : mode === 'platz1' ? 'Differenz zum Führenden. Die ersten 4 Nationen qualifizieren sich für das Finale.'
            : fourth !== null ? 'Differenz zu Platz 4 (Finale-Quali). Grün = vorne, rot = dahinter, gelb = genau auf Platz 4.'
              : 'Mindestens 4 Nationen nötig, um die Finale-Quali (Platz 4) zu berechnen.'}
      </p>
    </div>
  )
}

function PlayerRows({ players, onChange, onRemove }) {
  if (players.length === 0) return <p className="text-sm text-slate-500">Noch keine Spieler eingetragen. Trage oben das erste Ergebnis ein.</p>
  return (
    <div className="space-y-2">
      {players.map((p, i) => (
        <div key={p.key || i} className="flex items-center gap-2">
          <span className="w-20 text-xs text-slate-500">Spieler {i + 1}</span>
          <Input className="h-8" value={p.name || ''} onChange={(e) => onChange(p.key, { name: e.target.value })} placeholder="Name" />
          <Input className="h-8 w-24" type="number" min="0" value={p.gesamt ?? ''} placeholder="Gesamt"
            onChange={(e) => onChange(p.key, { gesamt: e.target.value === '' ? '' : parseFloat(e.target.value) })} />
          <Button variant="ghost" size="icon" onClick={() => onRemove(p.key)}><Trash2 className="h-4 w-4 text-red-500" /></Button>
        </div>
      ))}
    </div>
  )
}

function NationCard({ nation, ourTotal, ourPlayerCount, ourPlayers, expanded, onToggle, onChange, onRemove, onSetUs, onOurPlayerChange, onOurPlayerAdd, onOurPlayerRemove }) {
  const [entry, setEntry] = useState('')
  const update = (patch) => onChange({ ...nation, ...patch })
  const total = nationTotal(nation, ourTotal)
  const count = nationCount(nation, ourPlayerCount)
  const list = nation.is_us ? ourPlayers : nation.players || []

  const add = () => {
    if (entry === '' || isNaN(entry)) return
    if (nation.is_us) onOurPlayerAdd(`Spieler ${ourPlayers.length + 1}`, parseFloat(entry))
    else update({ players: [...(nation.players || []), { key: newKey('pl'), name: `Spieler ${(nation.players || []).length + 1}`, gesamt: parseFloat(entry) }] })
    setEntry('')
  }

  return (
    <div className={cn('rounded-xl border p-3', nation.is_us ? 'border-indigo-300 bg-indigo-50/50' : 'border-slate-200 bg-white')}>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={onToggle} className="p-1">{expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</button>
        <Flag country={nation.country} />
        <Select className="h-8 w-40" value={nation.country} onChange={(v) => update({ country: v })} options={NATIONS} placeholder="Land wählen" />
        <Input className="h-8 w-40" value={nation.club || ''} onChange={(e) => update({ club: e.target.value })} placeholder="Verein (optional)" />
        <span className="flex items-center gap-1 text-xs text-slate-500"><Users className="h-3 w-3" />{count}/{NATION_PLAYERS}</span>
        <span className="font-bold">{total}</span>
        <label className="flex items-center gap-1 text-xs"><input type="radio" name="is_us" checked={!!nation.is_us} onChange={onSetUs} />Wir</label>
        <Button variant="ghost" size="icon" onClick={onRemove}><Trash2 className="h-4 w-4 text-red-500" /></Button>
      </div>
      <div className="mt-2 flex gap-2">
        <Input className="h-8" type="number" min="0" value={entry} onChange={(e) => setEntry(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }}
          placeholder={`Gesamtholz Spieler ${list.length + 1}`} />
        <Button size="sm" variant="outline" onClick={add}><Plus className="h-4 w-4" />Spieler</Button>
      </div>
      {expanded && (
        <div className="mt-3">
          {nation.is_us
            ? <PlayerRows players={ourPlayers} onChange={onOurPlayerChange} onRemove={onOurPlayerRemove} />
            : <PlayerRows players={nation.players || []}
                onChange={(k, patch) => update({ players: nation.players.map((p) => (p.key === k ? { ...p, ...patch } : p)) })}
                onRemove={(k) => update({ players: nation.players.filter((p) => p.key !== k) })} />}
        </div>
      )}
    </div>
  )
}

export function NationsEditor({ participants, ourTotal, ourPlayers = [], onChange, onOurPlayerChange, onOurPlayerAdd, onOurPlayerRemove }) {
  const [expanded, setExpanded] = useState({})
  const list = participants.map((n) => ({ players: [], ...n }))
  const ourCount = ourPlayers.filter(played).length
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-500">Alle teilnehmenden Nationen inkl. uns. Unsere Ergebnisse kannst du in der „Wir“-Karte oder unter „Ergebnisse eintragen“ erfassen.</p>
        <Button size="sm" variant="outline" onClick={() => onChange([...list, { key: newKey('n'), country: '', club: '', total: 0, is_us: false, players: [] }])}>
          <Plus className="h-4 w-4" />Nation hinzufügen
        </Button>
      </div>
      {list.length > 0 && <NationsTable participants={list} ourTotal={ourTotal} ourPlayerCount={ourCount} ourPlayers={ourPlayers} />}
      {list.map((n) => (
        <NationCard key={n.key} nation={n} ourTotal={ourTotal} ourPlayerCount={ourCount} ourPlayers={ourPlayers}
          expanded={!!expanded[n.key]} onToggle={() => setExpanded((e) => ({ ...e, [n.key]: !e[n.key] }))}
          onChange={(nn) => onChange(list.map((x) => (x.key === n.key ? nn : x)))}
          onRemove={() => onChange(list.filter((x) => x.key !== n.key))}
          onSetUs={() => onChange(list.map((x) => ({ ...x, is_us: x.key === n.key })))}
          onOurPlayerChange={onOurPlayerChange} onOurPlayerAdd={onOurPlayerAdd} onOurPlayerRemove={onOurPlayerRemove} />
      ))}
      {list.length === 0 && <p className="text-sm text-slate-500">Noch keine Nationen hinzugefügt.</p>}
    </div>
  )
}
