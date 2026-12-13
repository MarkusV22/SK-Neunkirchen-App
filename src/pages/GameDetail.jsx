import { Fragment } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Calendar, Clock, Flag as FlagIcon, Home, Lock, MapPin, Pencil, Plane, Trash2, Trophy, Upload, User } from 'lucide-react'
import { db } from '../lib/db'
import { useAuth } from '../lib/auth'
import { COMPETITIONS } from '../lib/constants'
import { fmtLong } from '../lib/format'
import { nationTotal } from '../lib/gameCalc'
import { useSeasonLocks } from '../lib/seasonLocks'
import BackLink from '../components/BackLink'
import Flag from '../components/Flag'
import { MatchResultCard, TeamResultCard } from '../components/GameResults'
import { NationsTable } from '../components/Nations'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, ConfirmButton, Spinner, Table, Td, Th } from '../components/ui'

const Warn = ({ v }) => (v > 0 ? <Badge className="bg-red-100 text-red-700">{v}</Badge> : 0)

export default function GameDetail() {
  const [params] = useSearchParams()
  const id = params.get('id')
  const nav = useNavigate()
  const qc = useQueryClient()
  const { isAdmin } = useAuth()
  const { isSeasonLocked } = useSeasonLocks()
  const { data: g, isLoading } = useQuery({ queryKey: ['game', id], queryFn: () => db.Game.get(id), enabled: !!id })

  const del = useMutation({
    mutationFn: async () => {
      const ps = await db.Penalty.filter({ game_id: id })
      for (const p of ps) await db.Penalty.delete(p.id)
      await db.Game.delete(id)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['games'] }); qc.invalidateQueries({ queryKey: ['penalties'] }); nav('/Games') },
  })

  if (isLoading) return <Spinner />
  if (!g) return <div className="py-16 text-center"><p className="mb-4 text-slate-500">Spiel nicht gefunden</p><Link to="/Games"><Button>Zurück zu Spielen</Button></Link></div>

  const intl = g.competition === 'internationaler_pokal'
  const locked = isSeasonLocked(g.season)
  const canEdit = isAdmin && !locked
  const comp = COMPETITIONS[g.competition]
  const results = g.player_results || []
  const cols = ['volle', 'abraeumen', 'gesamt']

  const Row = ({ name, note, r }) => (
    <tr>
      <Td><div className="flex items-center gap-2"><div className="rounded-full bg-slate-100 p-1"><User className="h-3 w-3" /></div><span className="font-medium">{name}</span>{note && <span className="text-xs text-slate-500">{note}</span>}</div></Td>
      {cols.map((c) => <Td key={c} className="text-center">{r[c] || 0}</Td>)}
      <Td className="text-center"><Warn v={r.fehlwurf} /></Td>
      <Td className="text-center">{r.neuner || 0}</Td>
      {!intl && <Td className="text-center">{r.satzpunkte || 0}</Td>}
      {!intl && <Td className="text-center">{r.mannschaftspunkte || 0}</Td>}
      <Td className="text-center"><Warn v={r.bahnen_unter_140} /></Td>
    </tr>
  )

  return (
    <div className="max-w-5xl space-y-6">
      {g.details_missing && (
        <Card className="border-amber-200 bg-amber-50/50">
          <CardContent className="pt-5 text-sm text-amber-800">
            Aus dem ÖSKB-Ergebnisdienst übernommen. Volle, Abräumen und 9er stehen dort nicht
            {canEdit ? <> und müssen noch <Link className="underline" to={`/EditGame?id=${g.id}`}>ergänzt werden</Link>.</> : ' und werden noch ergänzt.'}
          </CardContent>
        </Card>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <BackLink to="/Games" />
          <div className="rounded-xl bg-gradient-to-br from-blue-400 to-blue-600 p-3 text-white shadow-lg"><Trophy className="h-6 w-6" /></div>
          <div>
            <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold">
              {intl ? 'Internationaler Pokal' : `vs. ${g.opponent || 'Unbekannt'}`}
              {intl && g.placement && <Badge className="bg-indigo-100 text-indigo-700"><Trophy className="h-3 w-3" />Platz {g.placement}</Badge>}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
              <span className="flex items-center gap-1"><Calendar className="h-4 w-4" />{g.date ? fmtLong(g.date) : '-'}</span>
              {g.location && <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{g.location}</span>}
              {g.home_away === 'heim' && <Badge className="bg-emerald-50 text-emerald-700"><Home className="h-3 w-3" />Heim</Badge>}
              {g.home_away === 'auswaerts' && <Badge className="bg-blue-50 text-blue-700"><Plane className="h-3 w-3" />Auswärts</Badge>}
              {comp && <Badge className={comp.color}>{comp.label}</Badge>}
              {g.status === 'geplant' && <Badge className="bg-purple-50 text-purple-700"><Clock className="h-3 w-3" />Geplant</Badge>}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          {locked && <Badge className="bg-amber-100 text-amber-700"><Lock className="h-3 w-3" />Saison gesperrt</Badge>}
          {canEdit && <Link to={`/EditGame?id=${id}`}><Button variant="outline"><Pencil className="h-4 w-4" />Bearbeiten</Button></Link>}
          {canEdit && (
            <ConfirmButton variant="outline" className="text-red-600" title="Spiel löschen?" description="Dieses Spiel und alle zugehörigen Strafen werden unwiderruflich gelöscht." onConfirm={() => del.mutate()}>
              <Trash2 className="h-4 w-4" />Löschen
            </ConfirmButton>
          )}
        </div>
      </div>

      {g.status === 'geplant' && (
        <Card className="bg-purple-50 border-purple-100">
          <CardContent className="flex flex-col gap-4 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Clock className="h-6 w-6 text-purple-600" />
              <div>
                <p className="font-semibold">Dieses Spiel ist geplant</p>
                <p className="text-sm text-slate-600">Sobald das Spiel gespielt wurde, kannst du hier den Spielbericht hochladen und die Ergebnisse erfassen.</p>
              </div>
            </div>
            {canEdit && <Link to={`/EditGame?id=${id}`}><Button variant="primary"><Upload className="h-4 w-4" />Spielbericht hochladen</Button></Link>}
          </CardContent>
        </Card>
      )}

      {g.status !== 'geplant' && g.opponent_total > 0 && (
        <MatchResultCard totalGesamt={g.total_gesamt} opponentTotal={g.opponent_total} totalSatzpunkte={g.total_satzpunkte}
          totalMannschaftspunkte={g.total_mannschaftspunkte} opponentSatzpunkte={g.opponent_satzpunkte}
          opponentMannschaftspunkte={g.opponent_mannschaftspunkte} result={g.result} />
      )}
      {g.status !== 'geplant' && <TeamResultCard playerResults={results} hidePoints={intl} />}

      {intl && g.participants?.length > 0 && (
        <div className="space-y-4">
          <NationsTable participants={g.participants} ourTotal={g.total_gesamt || 0}
            ourPlayerCount={results.filter((r) => r && (r.gesamt || r.gesamt === 0)).length} ourPlayers={results}
            title={g.status === 'gespielt' ? 'Endstand' : 'Aktuelle Tabelle'} />
          <Card>
            <CardHeader><CardTitle><FlagIcon className="h-5 w-5" />Einzelergebnisse je Nation</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {g.participants.map((n, i) => ({ ...n, key: n.key || `n${i}`, total: nationTotal(n, g.total_gesamt || 0) }))
                .sort((a, b) => b.total - a.total).map((n) => {
                  const ps = n.is_us ? results.map((r, i) => ({ name: r.player_name || `Spieler ${i + 1}`, gesamt: r.gesamt })) : (n.players || []).map((p, i) => ({ name: p.name || `Spieler ${i + 1}`, gesamt: p.gesamt }))
                  return (
                    <div key={n.key} className="rounded-lg bg-slate-50 p-3">
                      <div className="flex items-center gap-2">
                        <Flag country={n.country} /><span className="font-medium">{n.country}</span>
                        {n.club && <span className="text-sm text-slate-500">· {n.club}</span>}
                        {n.is_us && <Badge className="bg-indigo-600 text-white">Wir</Badge>}
                        <Badge className="ml-auto">{n.total}</Badge>
                      </div>
                      {ps.length > 0 && (
                        <details className="mt-2 text-sm">
                          <summary className="cursor-pointer text-slate-500">Spielerergebnisse anzeigen ({ps.length})</summary>
                          <div className="mt-2 grid grid-cols-2 gap-1 md:grid-cols-3">
                            {ps.map((p, i) => <div key={i} className="flex justify-between rounded bg-white px-2 py-1"><span>{p.name}</span><span className="font-medium">{p.gesamt ?? 0}</span></div>)}
                          </div>
                        </details>
                      )}
                    </div>
                  )
                })}
            </CardContent>
          </Card>
        </div>
      )}

      {g.status !== 'geplant' && (
        <Card>
          <CardHeader><CardTitle>Einzelergebnisse</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <thead><tr>
                <Th>Spieler</Th><Th className="text-center">Volle</Th><Th className="text-center">Abräumen</Th><Th className="text-center">Gesamt</Th>
                <Th className="text-center">Fehlwurf</Th><Th className="text-center">9er</Th>
                {!intl && <Th className="text-center">SP</Th>}{!intl && <Th className="text-center">MP</Th>}<Th className="text-center">&lt;140</Th>
              </tr></thead>
              <tbody>
                {results.map((r, i) => (
                  <Fragment key={i}>
                    <Row name={r.player_name} note={r.substitution_from ? `(bis Wurf ${r.substitution_from})` : null} r={r} />
                    {r.substitution_player_id && r.substitution_result && (
                      <Row name={r.substitution_player_name} note={r.substitution_to ? `(ab Wurf ${r.substitution_to})` : null} r={r.substitution_result} />
                    )}
                  </Fragment>
                ))}
              </tbody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
