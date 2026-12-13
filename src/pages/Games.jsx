import { currentSeason } from '../lib/season'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Calendar, ChevronRight, Clock, Home, Lock, MapPin, Plane, Plus, Trophy, Unlock } from 'lucide-react'
import { db } from '../lib/db'
import { useAuth } from '../lib/auth'
import { COMPETITIONS } from '../lib/constants'
import { fmtLong } from '../lib/format'
import { useSeasonLocks } from '../lib/seasonLocks'
import OeskbImport from '../components/OeskbImport'
import SeasonSelect from '../components/SeasonSelect'
import { Badge, Button, Card, ConfirmButton, Empty, PageHeader, Select, Spinner, cn } from '../components/ui'

export default function Games() {
  const { user, isAdmin } = useAuth()
  const [competition, setCompetition] = useState('all')
  const [homeAway, setHomeAway] = useState('all')
  const [status, setStatus] = useState('all')
  const [season, setSeason] = useState(currentSeason())
  const { data: games = [], isLoading } = useQuery({ queryKey: ['games'], queryFn: () => db.Game.list('-date') })
  const { isSeasonLocked, lockMutation, unlockMutation } = useSeasonLocks()
  const locked = season !== 'all' && isSeasonLocked(season)

  const list = games.filter((g) => (season === 'all' || g.season === season)
    && (competition === 'all' || g.competition === competition)
    && (homeAway === 'all' || g.home_away === homeAway)
    && (status === 'all' || (g.status || 'gespielt') === status))

  return (
    <div>
      <PageHeader icon={Trophy} color="from-blue-400 to-blue-600"
        title={<>Spiele{locked && <Badge className="bg-amber-100 text-amber-700"><Lock className="h-3 w-3" />Gesperrt</Badge>}</>}
        subtitle={season === 'all' ? `${list.length} Spiele insgesamt` : `${list.length} Spiele in Saison ${season}`}>
        <Link to={`/GamesOverview?season=${season}`}><Button variant="outline">Übersicht</Button></Link>
        {isAdmin && season !== 'all' && (locked ? (
          <ConfirmButton variant="outline" danger={false} confirmLabel="Entsperren" title={`Saison ${season} wieder öffnen?`}
            description="Die Saison wird entsperrt und Spiele können wieder bearbeitet werden." onConfirm={() => unlockMutation.mutate(season)}>
            <Unlock className="h-4 w-4" />Saison öffnen
          </ConfirmButton>
        ) : (
          <ConfirmButton variant="outline" danger={false} confirmLabel="Abschließen" title={`Saison ${season} abschließen?`}
            description="Die Saison wird gesperrt. Es können keine neuen Spiele mehr eingetragen oder bestehende Spiele bearbeitet werden. Du kannst die Saison jederzeit wieder öffnen."
            onConfirm={() => lockMutation.mutate({ season, userEmail: user?.email })}>
            <Lock className="h-4 w-4" />Saison abschließen
          </ConfirmButton>
        ))}
        {isAdmin && !locked && <Link to={`/NewGame?season=${season}`}><Button variant="primary"><Plus className="h-4 w-4" />Neues Spiel</Button></Link>}
      </PageHeader>

      {isAdmin && !isLoading && <OeskbImport games={games} isSeasonLocked={isSeasonLocked} />}

      <div className="mb-6 flex flex-wrap gap-2">
        <SeasonSelect value={season} onChange={setSeason} includeAllTime />
        <Select className="w-52" value={competition} onChange={setCompetition} options={[{ value: 'all', label: 'Alle Wettbewerbe' }, ...Object.entries(COMPETITIONS).map(([value, c]) => ({ value, label: c.label }))]} />
        <Select className="w-36" value={homeAway} onChange={setHomeAway} options={[{ value: 'all', label: 'Heim & Auswärts' }, { value: 'heim', label: 'Heim' }, { value: 'auswaerts', label: 'Auswärts' }]} />
        <Select className="w-36" value={status} onChange={setStatus} options={[{ value: 'all', label: 'Alle Spiele' }, { value: 'geplant', label: 'Geplant' }, { value: 'gespielt', label: 'Gespielt' }]} />
      </div>

      {isLoading ? <Spinner /> : games.length === 0 ? <Empty icon={Trophy} title="Keine Spiele vorhanden" text="Trage dein erstes Spiel ein" />
        : list.length === 0 ? <Empty icon={Trophy} title="Keine Spiele gefunden" text="Passe die Filter an oder trage ein neues Spiel ein" />
        : (
          <div className="space-y-3">
            {list.map((g) => {
              const intl = g.competition === 'internationaler_pokal'
              const comp = COMPETITIONS[g.competition]
              return (
                <Link key={g.id} to={`/GameDetail?id=${g.id}`}>
                  <Card className="group mb-3 p-5 transition hover:shadow-md">
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="mb-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                          <Calendar className="h-4 w-4" /><span>{g.date ? fmtLong(g.date) : 'Kein Datum'}</span>
                          {g.home_away === 'heim' && <Badge className="bg-emerald-50 text-emerald-700"><Home className="h-3 w-3" />Heim</Badge>}
                          {g.home_away === 'auswaerts' && <Badge className="bg-blue-50 text-blue-700"><Plane className="h-3 w-3" />Auswärts</Badge>}
                          {g.status === 'geplant' && <Badge className="bg-purple-50 text-purple-700"><Clock className="h-3 w-3" />Geplant</Badge>}
                          {g.details_missing && <Badge className="bg-amber-50 text-amber-700">ÖSKB · 9er fehlen</Badge>}
                        </div>
                        <h3 className="mb-2 flex flex-wrap items-center gap-2 text-lg font-semibold text-slate-800">
                          {intl ? 'Internationaler Pokal' : `vs. ${g.opponent || 'Unbekannter Gegner'}`}
                          {intl && g.placement && <Badge className="bg-indigo-100 text-indigo-700">Platz {g.placement}</Badge>}
                        </h3>
                        <div className="flex flex-wrap gap-2">
                          {comp && <Badge className={comp.color}><Trophy className="h-3 w-3" />{comp.label}</Badge>}
                          {g.location && <Badge><MapPin className="h-3 w-3" />{g.location}</Badge>}
                          {g.total_gesamt > 0 && <Badge className="bg-purple-50 text-purple-700 font-semibold">{g.total_gesamt} Holz</Badge>}
                          {g.result && <Badge className={cn('font-semibold', g.result === 'win' ? 'bg-emerald-100 text-emerald-700' : g.result === 'loss' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700')}>{g.total_mannschaftspunkte}:{g.opponent_mannschaftspunkte} MP</Badge>}
                        </div>
                      </div>
                      <ChevronRight className="h-6 w-6 shrink-0 text-slate-300 group-hover:text-emerald-500" />
                    </div>
                  </Card>
                </Link>
              )
            })}
          </div>
        )}
    </div>
  )
}
