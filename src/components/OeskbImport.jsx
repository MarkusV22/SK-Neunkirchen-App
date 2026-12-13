// Neue Spiele aus dem ÖSKB-Ergebnisdienst automatisch übernehmen (nur Admins).
// Läuft beim Öffnen der Spiele-Seite; bereits übernommene Spiele erkennt die App an oeskb_id.
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, CloudDownload, Loader2, RefreshCw } from 'lucide-react'
import { db } from '../lib/db'
import { fmtLong } from '../lib/format'
import { findNewGames, importGame } from '../lib/oeskb'
import { applyGamePenalties } from '../lib/penalties'
import { currentSeason } from '../lib/season'
import { Button, Card, CardContent } from './ui'

export default function OeskbImport({ games, isSeasonLocked }) {
  const qc = useQueryClient()
  const [state, setState] = useState('idle') // idle | running | done | error
  const [log, setLog] = useState([])
  const [error, setError] = useState(null)
  const started = useRef(false)
  const columnMissing = games.length > 0 && !('oeskb_id' in games[0])
  const pending = games.filter((g) => g.details_missing)

  const run = async () => {
    const season = currentSeason()
    if (isSeasonLocked(season)) return
    setState('running'); setError(null)
    try {
      const fresh = await db.Game.list('-date') // aktueller Stand, damit nichts doppelt angelegt wird
      const entries = await findNewGames(season, fresh)
      if (!entries.length) { setState('done'); setLog([]); return }
      const [players, opponents] = await Promise.all([db.Player.list(), db.Opponent.list()])
      const out = []
      for (const entry of entries) {
        try {
          const r = await importGame(entry, { games: fresh, players, opponents, applyPenalties: applyGamePenalties })
          out.push({ entry, ...r })
        } catch (e) {
          out.push({ entry, action: 'error', message: e.message })
        }
      }
      setLog(out)
      setState('done')
      ;['games', 'penalties', 'players', 'opponents'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))
    } catch (e) {
      setError(e.message); setState('error')
    }
  }

  useEffect(() => {
    if (started.current || columnMissing || !games.length) return
    started.current = true
    run()
  }, [games, columnMissing])

  if (columnMissing) {
    return (
      <Card className="mb-6 border-amber-200 bg-amber-50/50">
        <CardContent className="flex items-start gap-3 pt-5 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>ÖSKB-Import ist noch nicht eingerichtet: bitte einmal <code>supabase/oeskb-import.sql</code> im Supabase SQL Editor ausführen.</span>
        </CardContent>
      </Card>
    )
  }

  const imported = log.filter((l) => l.action === 'created' || l.action === 'filled')
  const linked = log.filter((l) => l.action === 'linked')
  const failed = log.filter((l) => l.action === 'error')
  const unmatched = [...new Set(log.flatMap((l) => l.unmatched || []))]
  if (state === 'done' && !log.length && !pending.length) return null

  return (
    <Card className="mb-6 border-emerald-200 bg-emerald-50/40">
      <CardContent className="space-y-2 pt-5 text-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold text-emerald-800">
            <CloudDownload className="h-5 w-5" />ÖSKB-Ergebnisdienst
          </div>
          <Button variant="outline" size="sm" disabled={state === 'running'} onClick={run}>
            {state === 'running' ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}Prüfen
          </Button>
        </div>
        {state === 'running' && <p className="text-slate-600">Suche neue Spiele…</p>}
        {state === 'error' && <p className="text-red-600">Fehler: {error}</p>}
        {imported.length > 0 && (
          <div>
            <p className="flex items-center gap-1.5 text-emerald-700"><CheckCircle2 className="h-4 w-4" />{imported.length} {imported.length === 1 ? 'Spiel' : 'Spiele'} übernommen:</p>
            <ul className="list-disc pl-6 text-slate-700">
              {imported.map((l) => <li key={l.entry.id}><Link className="underline" to={`/GameDetail?id=${l.gameId}`}>{fmtLong(l.entry.date)} vs. {l.entry.opponent} ({l.entry.ours}:{l.entry.theirs})</Link></li>)}
            </ul>
          </div>
        )}
        {linked.length > 0 && <p className="text-slate-600">{linked.length} bereits eingetragene {linked.length === 1 ? 'Spiel' : 'Spiele'} mit dem ÖSKB verknüpft.</p>}
        {unmatched.length > 0 && <p className="text-amber-700">Nicht zugeordnete Spieler (als Gast eingetragen): {unmatched.join(', ')}</p>}
        {failed.map((l) => <p key={l.entry.id} className="text-red-600">{fmtLong(l.entry.date)} vs. {l.entry.opponent}: {l.message}</p>)}
        {pending.length > 0 && (
          <div className="text-amber-800">
            <p className="flex items-center gap-1.5"><AlertTriangle className="h-4 w-4" />Volle, Abräumen und 9er stehen nicht im ÖSKB-Spielbericht. Bitte ergänzen:</p>
            <ul className="list-disc pl-6">
              {pending.map((g) => <li key={g.id}><Link className="underline" to={`/EditGame?id=${g.id}`}>{fmtLong(g.date)} vs. {g.opponent}</Link></li>)}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
