import { currentSeason } from '../lib/season'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Award, BarChart3, Home, Plane, Target, TrendingUp, Trophy } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { db } from '../lib/db'
import { COMPETITIONS } from '../lib/constants'
import { teamStats } from '../lib/gameCalc'
import BackLink from '../components/BackLink'
import SeasonSelect from '../components/SeasonSelect'
import { Card, CardContent, CardHeader, CardTitle, PageHeader, Spinner, Tab, TabPanel, Tabs, TabsList, Table, Td, Th } from '../components/ui'

function StatsCard({ data, title }) {
  const tiles = [
    { label: 'Ø Gesamt', v: data.avg_gesamt, icon: Award, sub: `${data.games} Spiele` },
    { label: 'Ø Volle', v: data.avg_volle, icon: TrendingUp }, { label: 'Ø Abräumen', v: data.avg_abraeumen, icon: TrendingUp },
    { label: 'Ø 9er', v: data.avg_neuner, icon: Target }, { label: 'Ø Fehlwurf', v: data.avg_fehlwurf, icon: AlertTriangle },
    { label: 'Ø Satzpunkte', v: data.avg_satzpunkte, icon: Target }, { label: 'Ø MP', v: data.avg_mannschaftspunkte, icon: Trophy },
    { label: 'Ø <140', v: data.avg_bahnen_unter_140, icon: AlertTriangle },
  ]
  return (
    <Card>
      <CardHeader><CardTitle className="justify-between">{title}{data.games > 0 && <span className="text-sm font-normal text-slate-500">{data.wins}S - {data.draws}U - {data.losses}N</span>}</CardTitle></CardHeader>
      <CardContent className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-xl bg-slate-50 p-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-500"><t.icon className="h-4 w-4" />{t.label}</div>
            <p className="text-2xl font-bold">{t.v}</p>
            {t.sub && <p className="text-xs text-slate-500">{t.sub}</p>}
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

export default function GamesOverview() {
  const [params] = useSearchParams()
  const [season, setSeason] = useState(params.get('season') || currentSeason())
  const { data: games = [], isLoading } = useQuery({ queryKey: ['games'], queryFn: () => db.Game.list('-date') })

  const played = useMemo(() => games.filter((g) => g.status !== 'geplant' && (season === 'all' || g.season === season)), [games, season])
  const s = useMemo(() => {
    const byCompetition = {}
    Object.keys(COMPETITIONS).forEach((c) => { const l = played.filter((g) => g.competition === c); if (l.length) byCompetition[c] = teamStats(l) })
    return { all: teamStats(played), home: teamStats(played.filter((g) => g.home_away === 'heim')), away: teamStats(played.filter((g) => g.home_away === 'auswaerts')), byCompetition }
  }, [played])
  const chart = [
    { name: 'Gesamt', Heim: s.home.avg_gesamt, Auswärts: s.away.avg_gesamt },
    { name: 'Volle', Heim: s.home.avg_volle, Auswärts: s.away.avg_volle },
    { name: 'Abräumen', Heim: s.home.avg_abraeumen, Auswärts: s.away.avg_abraeumen },
  ]

  if (isLoading) return <Spinner />
  return (
    <div>
      <PageHeader back={<BackLink to="/Games" />} icon={BarChart3} color="from-purple-400 to-purple-600" title="Mannschaftsübersicht" subtitle={`${played.length} Spiele`}>
        <SeasonSelect value={season} onChange={setSeason} includeAllTime />
      </PageHeader>
      <Tabs defaultValue="all">
        <TabsList>
          <Tab value="all">Gesamt</Tab><Tab value="home"><Home className="h-4 w-4" />Heim</Tab><Tab value="away"><Plane className="h-4 w-4" />Auswärts</Tab>
          <Tab value="comparison">Vergleich</Tab><Tab value="competition">Nach Wettbewerb</Tab>
        </TabsList>
        <TabPanel value="all"><StatsCard data={s.all} title={`Gesamtstatistik ${season === 'all' ? '(Alle Zeiten)' : season}`} /></TabPanel>
        <TabPanel value="home">{s.home.games ? <StatsCard data={s.home} title="Heimspiele" /> : <Card className="p-8 text-center text-slate-500">Keine Heimspiele vorhanden</Card>}</TabPanel>
        <TabPanel value="away">{s.away.games ? <StatsCard data={s.away} title="Auswärtsspiele" /> : <Card className="p-8 text-center text-slate-500">Keine Auswärtsspiele vorhanden</Card>}</TabPanel>
        <TabPanel value="comparison">
          <Card>
            <CardHeader><CardTitle>Heim vs. Auswärts</CardTitle></CardHeader>
            <CardContent>
              {s.home.games && s.away.games ? (
                <>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={chart}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis /><Tooltip /><Legend />
                      <Bar dataKey="Heim" fill="#10b981" /><Bar dataKey="Auswärts" fill="#3b82f6" /></BarChart>
                  </ResponsiveContainer>
                  <Table className="mt-4">
                    <thead><tr><Th /><Th className="text-center">Spiele</Th><Th className="text-center">Bilanz</Th><Th className="text-center">Ø Gesamt</Th><Th className="text-center">Ø Volle</Th><Th className="text-center">Ø Abräumen</Th><Th className="text-center">Ø MP</Th></tr></thead>
                    <tbody>
                      {[['Heim', s.home], ['Auswärts', s.away]].map(([l, d]) => (
                        <tr key={l}><Td className="font-medium">{l}</Td><Td className="text-center">{d.games}</Td><Td className="text-center">{d.wins}-{d.draws}-{d.losses}</Td>
                          <Td className="text-center">{d.avg_gesamt}</Td><Td className="text-center">{d.avg_volle}</Td><Td className="text-center">{d.avg_abraeumen}</Td><Td className="text-center">{d.avg_mannschaftspunkte}</Td></tr>
                      ))}
                    </tbody>
                  </Table>
                </>
              ) : <p className="py-8 text-center text-slate-500">Für einen Vergleich werden sowohl Heim- als auch Auswärtsspiele benötigt</p>}
            </CardContent>
          </Card>
        </TabPanel>
        <TabPanel value="competition" className="space-y-4">
          {Object.keys(s.byCompetition).length
            ? Object.entries(s.byCompetition).map(([c, d]) => <StatsCard key={c} data={d} title={COMPETITIONS[c]?.label || c} />)
            : <Card className="p-8 text-center text-slate-500">Keine Spiele mit Wettbewerbszuordnung vorhanden</Card>}
        </TabPanel>
      </Tabs>
    </div>
  )
}
