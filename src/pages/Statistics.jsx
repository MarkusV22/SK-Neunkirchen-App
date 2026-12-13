import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BarChart3, Crown, User } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { db } from '../lib/db'
import { STAT_FIELDS, STAT_LABELS } from '../lib/constants'
import { playerStats } from '../lib/gameCalc'
import { currentSeason } from '../lib/season'
import SeasonSelect from '../components/SeasonSelect'
import { Badge, Card, CardContent, CardHeader, CardTitle, Checkbox, Label, PageHeader, Select, Tab, TabPanel, Tabs, TabsList, Table, Td, Th, cn } from '../components/ui'

const Avatar = ({ p, size = 'h-12 w-12' }) => (p.photo_url
  ? <img src={p.photo_url} alt={p.name} className={cn(size, 'rounded-xl object-cover')} />
  : <div className={cn(size, 'flex items-center justify-center rounded-xl bg-slate-100')}><User className="h-5 w-5 text-slate-400" /></div>)

const DiffBadge = ({ v }) => (
  <Badge className={v > 0 ? 'bg-emerald-100 text-emerald-700' : v < 0 ? 'bg-red-100 text-red-700' : ''}>{v > 0 ? '+' : ''}{v}</Badge>
)

const MAIN = [['gesamt', 'Ø Gesamt'], ['volle', 'Ø Volle'], ['abraeumen', 'Ø Abräumen'], ['neuner', 'Ø 9er']]
const CATEGORY_OPTIONS = STAT_FIELDS.map((f) => ({ value: f, label: f === 'mannschaftspunkte' ? 'Mannschaftspunkte' : STAT_LABELS[f] }))
const Y_DOMAIN = { gesamt: [500, 800], volle: [300, 500], abraeumen: [140, 350] }

export default function Statistics() {
  const [player, setPlayer] = useState('all')
  const [season, setSeason] = useState(currentSeason())
  const [sortBy, setSortBy] = useState('gesamt')
  const [sortMode, setSortMode] = useState('average')
  const [compare, setCompare] = useState([])
  const [category, setCategory] = useState('gesamt')
  const [perGame, setPerGame] = useState(false)
  const [location, setLocation] = useState('all')
  const [homeAway, setHomeAway] = useState('all')
  const { data: players = [] } = useQuery({ queryKey: ['players'], queryFn: () => db.Player.list() })
  const { data: games = [] } = useQuery({ queryKey: ['games'], queryFn: () => db.Game.list('-date') })

  const filtered = useMemo(() => games.filter((g) => g.status !== 'geplant' && (season === 'all' || g.season === season) && (location === 'all' || g.location === location) && (homeAway === 'all' || g.home_away === homeAway)), [games, season, location, homeAway])
  const locations = useMemo(() => [...new Set(games.map((g) => g.location).filter(Boolean))].sort(), [games])
  const stats = useMemo(() => playerStats(players, filtered), [players, filtered])
  const withGames = Object.values(stats).filter((s) => s.games > 0)

  const radar = useMemo(() => {
    if (player === 'all' || !stats[player]) return null
    const s = stats[player]
    const max = (k) => Math.max(...Object.values(stats).map((x) => x.averages[k] || 0), 1)
    return [['Volle', 'volle'], ['Abräumen', 'abraeumen'], ['9er', 'neuner'], ['Satzpunkte', 'satzpunkte'], ['MP', 'mannschaftspunkte']]
      .map(([subject, k]) => ({ subject, A: (s.averages[k] / max(k)) * 100, fullMark: 100 }))
  }, [player, stats])

  const sel = stats[player]

  return (
    <div>
      <PageHeader icon={BarChart3} color="from-purple-400 to-purple-600" title="Statistiken" subtitle={season === 'all' ? 'Alle Zeiten' : `Saison ${season}`}>
        <SeasonSelect value={season} onChange={setSeason} includeAllTime />
        <Select className="w-48" value={player} onChange={setPlayer} options={[{ value: 'all', label: 'Alle Spieler' }, ...players.map((p) => ({ value: p.id, label: p.name }))]} />
        <Select className="w-44" value={location} onChange={setLocation} options={[{ value: 'all', label: 'Alle Spielorte' }, ...locations]} />
        <Select className="w-36" value={homeAway} onChange={setHomeAway} options={[{ value: 'all', label: 'Alle' }, { value: 'heim', label: 'Heim' }, { value: 'auswaerts', label: 'Auswärts' }]} />
      </PageHeader>

      <Tabs defaultValue="overview">
        <TabsList><Tab value="overview">Übersicht</Tab><Tab value="comparison">Vergleich</Tab><Tab value="details">Detailtabelle</Tab></TabsList>

        <TabPanel value="overview" className="space-y-4">
          {player !== 'all' && sel && (
            <>
              <Card className="p-5">
                <div className="mb-4 flex items-center gap-3"><Avatar p={sel.player} size="h-16 w-16" /><div><h2 className="text-xl font-bold">{sel.player.name}</h2><p className="text-sm text-slate-500">{sel.games} Spiele</p></div></div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {MAIN.map(([k, l]) => <div key={k} className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{l}</p><p className="text-2xl font-bold">{sel.averages[k]}</p></div>)}
                </div>
              </Card>
              {radar && (
                <Card>
                  <CardHeader><CardTitle>Stärken-Profil</CardTitle></CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <RadarChart data={radar}><PolarGrid /><PolarAngleAxis dataKey="subject" /><PolarRadiusAxis angle={30} domain={[0, 100]} />
                        <Radar name={sel.player.name} dataKey="A" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.5} /></RadarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              )}
              <Card>
                <CardHeader><CardTitle>Alle Werte</CardTitle></CardHeader>
                <CardContent className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {STAT_FIELDS.map((k) => <div key={k} className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{STAT_LABELS[k]}</p><p className="text-xl font-bold">{sel.totals[k]}</p><p className="text-xs text-slate-500">Ø {sel.averages[k]}</p></div>)}
                </CardContent>
              </Card>
            </>
          )}
          {player === 'all' && (
            <div className="space-y-3">
              {[...withGames].sort((a, b) => b.averages.gesamt - a.averages.gesamt).map((s, i) => (
                <Card key={s.player.id} className="p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div className="flex items-center gap-3">
                      {i === 0 && <Crown className="h-5 w-5 text-amber-500" />}
                      <Avatar p={s.player} />
                      <div><h3 className="font-semibold">{s.player.name}</h3><p className="text-sm text-slate-500">{s.games} Spiele</p></div>
                    </div>
                    <div className="grid grid-cols-4 gap-4 text-center">
                      {MAIN.map(([k, l]) => <div key={k}><p className="text-xs text-slate-500">{l}</p><p className="text-lg font-bold">{s.averages[k]}</p></div>)}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabPanel>

        <TabPanel value="comparison" className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Spielerauswahl & Einstellungen</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="mb-2">Spieler auswählen (1 Spieler = Detailansicht, 2+ = Vergleich)</Label>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                  {withGames.map((s) => (
                    <label key={s.player.id} className="flex items-center gap-2 text-sm">
                      <Checkbox checked={compare.includes(s.player.id)} onChange={(on) => setCompare(on ? [...compare, s.player.id] : compare.filter((x) => x !== s.player.id))} />{s.player.name}
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-end gap-4">
                <div><Label>Kategorie</Label><Select className="w-52" value={category} onChange={setCategory} options={CATEGORY_OPTIONS} /></div>
                <label className="flex items-center gap-2 text-sm"><Checkbox checked={perGame} onChange={setPerGame} />Einzelne Spielergebnisse anzeigen</label>
              </div>
            </CardContent>
          </Card>

          {compare.length >= 2 && (
            <Card>
              <CardHeader><CardTitle>{STAT_LABELS[category]} – {perGame ? 'Pro Spiel' : 'Durchschnitt'}</CardTitle></CardHeader>
              <CardContent>
                {perGame ? (
                  <Table>
                    <thead><tr><Th>Gegner</Th><Th>Bahn</Th>{compare.map((id) => <Th key={id} className="text-center">{stats[id]?.player.name}</Th>)}{compare.length === 2 && <Th className="text-center">Differenz</Th>}</tr></thead>
                    <tbody>
                      {filtered.map((g) => {
                        const vals = compare.map((id) => g.player_results?.find((r) => r.player_id === id)?.[category] || 0)
                        return <tr key={g.id}><Td>{g.opponent}</Td><Td>{g.location}</Td>{vals.map((v, i) => <Td key={i} className="text-center">{v}</Td>)}{compare.length === 2 && <Td className="text-center"><DiffBadge v={vals[0] - vals[1]} /></Td>}</tr>
                      })}
                    </tbody>
                  </Table>
                ) : (
                  <Table>
                    <thead><tr><Th>Spieler</Th><Th className="text-center">{STAT_LABELS[category]}</Th>{compare.length === 2 && <Th className="text-center">Differenz</Th>}</tr></thead>
                    <tbody>
                      {compare.map((id, i) => {
                        const v = stats[id]?.averages[category] || 0
                        const first = stats[compare[0]]?.averages[category] || 0
                        return <tr key={id}><Td className="font-medium">{stats[id]?.player.name}</Td><Td className="text-center">{v}</Td>{compare.length === 2 && <Td className="text-center">{i === 1 && <DiffBadge v={Math.round((first - v) * 10) / 10} />}</Td>}</tr>
                      })}
                    </tbody>
                  </Table>
                )}
              </CardContent>
            </Card>
          )}

          {compare.length === 1 && (() => {
            const id = compare[0], s = stats[id]
            if (!s) return null
            const rows = filtered.map((g) => { const r = g.player_results?.find((x) => x.player_id === id); return r ? { game: g, value: r[category] ?? 0 } : null }).filter(Boolean)
            const vals = rows.map((r) => r.value)
            const avg = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : 0
            return (
              <>
                <div className="grid grid-cols-3 gap-3">
                  {[['Durchschnitt', avg], ['Bestwert', vals.length ? Math.max(...vals) : 0], ['Schlechtester', vals.length ? Math.min(...vals) : 0]].map(([l, v]) => (
                    <Card key={l} className="p-4 text-center"><p className="text-xs text-slate-500">{l}</p><p className="text-2xl font-bold">{v}</p></Card>
                  ))}
                </div>
                <Card>
                  <CardHeader><CardTitle>{s.player.name} – {STAT_LABELS[category]} pro Spiel</CardTitle></CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={rows.map((r, i) => ({ name: r.game.opponent || `Spiel ${i + 1}`, value: r.value }))}>
                        <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-30} textAnchor="end" height={50} />
                        <YAxis domain={Y_DOMAIN[category] || ['auto', 'auto']} /><Tooltip /><Bar dataKey="value" fill="#8b5cf6" name={STAT_LABELS[category]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-5">
                    <Table>
                      <thead><tr><Th>Datum</Th><Th>Gegner</Th><Th>Ort</Th><Th className="text-center">{STAT_LABELS[category]}</Th><Th className="text-center">Diff. zum Ø</Th></tr></thead>
                      <tbody>{rows.map(({ game: g, value }) => <tr key={g.id}><Td>{g.date}</Td><Td>{g.opponent}</Td><Td>{g.location}</Td><Td className="text-center">{value}</Td><Td className="text-center"><DiffBadge v={Math.round((value - avg) * 10) / 10} /></Td></tr>)}</tbody>
                    </Table>
                  </CardContent>
                </Card>
              </>
            )
          })()}
          {compare.length === 0 && <Card className="p-8 text-center text-slate-500">Wähle mindestens 1 Spieler für die Ansicht aus</Card>}
        </TabPanel>

        <TabPanel value="details">
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Detaillierte Statistiken</CardTitle>
              <div className="flex gap-2">
                <Select className="w-48" value={sortBy} onChange={setSortBy} options={[...STAT_FIELDS.map((f) => ({ value: f, label: `Nach ${STAT_LABELS[f]}` })), { value: 'name', label: 'Nach Name' }]} />
                <Select className="w-44" value={sortMode} onChange={setSortMode} options={[{ value: 'average', label: 'Nach Schnitt' }, { value: 'total', label: 'Nach Gesamtzahl' }]} />
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <thead><tr><Th>Spieler</Th><Th className="text-center">Spiele</Th>{STAT_FIELDS.map((f) => <Th key={f} className="text-center whitespace-nowrap">{STAT_LABELS[f]} (Σ / Ø)</Th>)}</tr></thead>
                <tbody>
                  {[...withGames].sort((a, b) => {
                    if (sortBy === 'name') return a.player.name.localeCompare(b.player.name)
                    const src = sortMode === 'average' ? 'averages' : 'totals'
                    return b[src][sortBy] - a[src][sortBy]
                  }).map((s, i) => (
                    <tr key={s.player.id}>
                      <Td><div className="flex items-center gap-2">{sortBy === 'gesamt' && i === 0 && <Crown className="h-4 w-4 text-amber-500" />}<Avatar p={s.player} size="h-8 w-8" /><span className="font-medium whitespace-nowrap">{s.player.name}</span></div></Td>
                      <Td className="text-center"><Badge>{s.games}</Badge></Td>
                      {STAT_FIELDS.map((f) => <Td key={f} className="text-center"><span className="font-medium">{s.totals[f]}</span><span className="block text-xs text-slate-500">{s.averages[f]}</span></Td>)}
                    </tr>
                  ))}
                </tbody>
              </Table>
            </CardContent>
          </Card>
        </TabPanel>
      </Tabs>
    </div>
  )
}
