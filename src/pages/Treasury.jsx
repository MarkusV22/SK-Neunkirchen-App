import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, BookOpen, CheckCircle2, Coins, Edit2, Lock, LogIn, Plus, Settings, Trash2, Unlock, User, Users, Wallet } from 'lucide-react'
import { db } from '../lib/db'
import { useAuth } from '../lib/auth'
import { PENALTY_TYPES } from '../lib/constants'
import { eur, fmtDate } from '../lib/format'
import { rebalancePlayer } from '../lib/penalties'
import { currentSeason, seasonForDate, today } from '../lib/season'
import { useSeasonLocks } from '../lib/seasonLocks'
import SeasonSelect from '../components/SeasonSelect'
import { Cashbook, PenaltySettingsCard, PlayerPenaltyCard } from '../components/Treasury'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Checkbox, ConfirmButton, Dialog, Input, Label, PageHeader, Select, Spinner, Tab, TabPanel, Tabs, TabsList, Table, Td, Th, cn } from '../components/ui'

const SORTS = [
  ['total_desc', 'Meiste Strafen (Gesamt)'], ['total_asc', 'Wenigste Strafen'], ['open_desc', 'Meiste offene Strafen'],
  ['fehlwurf_desc', 'Meiste Fehlwurf-Strafen'], ['bahn_unter_140_desc', 'Meiste Bahn <140 Strafen'],
  ['keine_100_neuner_desc', 'Meiste Neuner-Strafen'], ['name_asc', 'Name (A-Z)'],
]
const EMPTY = () => ({ player_id: '', amount: '', description: '', date: today() })

// War der Spieler in der Saison (Juli bis Juni) Mitglied?
const memberInSeason = (p, season) => {
  if (!season || season === 'all') return true
  const [y] = season.split('/').map(Number)
  const start = new Date(`${y}-07-01`), end = new Date(`${y + 1}-06-30`)
  const since = p.member_since ? new Date(p.member_since) : null
  const until = p.member_until ? new Date(p.member_until) : null
  return !((since && since > end) || (until && until < start))
}

export default function Treasury() {
  const { user, isAdmin, isAuthenticated, loading } = useAuth()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [sort, setSort] = useState('total_desc')
  const [typeFilter, setTypeFilter] = useState('all')
  const [season, setSeason] = useState(currentSeason())
  const [form, setForm] = useState(EMPTY())
  const { isSeasonLocked, lockMutation, unlockMutation } = useSeasonLocks()
  const locked = isSeasonLocked(season)
  const canEdit = isAdmin && !locked

  const { data: players = [] } = useQuery({ queryKey: ['players'], queryFn: () => db.Player.list() })
  const { data: penalties = [], isLoading } = useQuery({ queryKey: ['penalties'], queryFn: () => db.Penalty.list('-date'), enabled: isAuthenticated })
  const { data: payments = [] } = useQuery({ queryKey: ['payments'], queryFn: () => db.Payment.list('-date'), enabled: isAuthenticated })
  const refresh = () => ['penalties', 'players', 'payments'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))
  const reset = () => { setOpen(false); setEditing(null); setForm(EMPTY()) }

  const createPenalty = useMutation({
    mutationFn: async (data) => {
      const p = await db.Penalty.create(data)
      if ((players.find((x) => x.id === data.player_id)?.balance || 0) > 0) await rebalancePlayer(data.player_id)
      return p
    },
    onSuccess: () => { refresh(); reset() },
  })
  const updatePenalty = useMutation({ mutationFn: ({ id, data }) => db.Penalty.update(id, data), onSuccess: refresh })
  const deletePenalty = useMutation({ mutationFn: (id) => db.Penalty.delete(id), onSuccess: refresh })
  const recordPayment = useMutation({
    mutationFn: async ({ playerId, amount }) => {
      const p = players.find((x) => x.id === playerId)
      await db.Payment.create({ player_id: playerId, player_name: p?.name || '', amount, date: today(), description: 'Einzahlung' })
      await rebalancePlayer(playerId)
    },
    onSuccess: refresh,
  })
  const editPayment = useMutation({
    mutationFn: async ({ id, data }) => { const pay = payments.find((p) => p.id === id); await db.Payment.update(id, data); await rebalancePlayer(pay.player_id) },
    onSuccess: refresh,
  })
  const deletePayment = useMutation({
    mutationFn: async (id) => { const pay = payments.find((p) => p.id === id); await db.Payment.delete(id); await rebalancePlayer(pay.player_id) },
    onSuccess: refresh,
  })

  const seasonPenalties = useMemo(() => (season === 'all' ? penalties : penalties.filter((p) => seasonForDate(p.date) === season)), [penalties, season])
  const seasonPlayers = useMemo(() => players.filter((p) => memberInSeason(p, season)), [players, season])

  const summary = useMemo(() => {
    const total = seasonPenalties.reduce((a, p) => a + (p.amount || 0), 0)
    const paid = seasonPenalties.filter((p) => p.paid).reduce((a, p) => a + (p.amount || 0), 0)
    const byPlayer = {}
    seasonPlayers.forEach((p) => { byPlayer[p.id] = { id: p.id, name: p.name, total: 0, paid: 0, open: 0, fehlwurf: 0, bahn_unter_140: 0, keine_100_neuner: 0, manuell: 0 } })
    const byType = Object.fromEntries(Object.keys(PENALTY_TYPES).map((t) => [t, { total: 0, count: 0 }]))
    for (const p of seasonPenalties) {
      const s = byPlayer[p.player_id]
      if (s) { s.total += p.amount || 0; p.paid ? (s.paid += p.amount || 0) : (s.open += p.amount || 0); if (s[p.type] !== undefined) s[p.type] += p.amount || 0 }
      if (byType[p.type]) { byType[p.type].total += p.amount || 0; byType[p.type].count++ }
    }
    return { total, paid, open: total - paid, byPlayer, byType }
  }, [seasonPenalties, seasonPlayers])

  const sorted = useMemo(() => {
    const l = Object.values(summary.byPlayer)
    const [key, dir] = sort.split(/_(?=asc|desc)/)
    if (key === 'name') return l.sort((a, b) => a.name.localeCompare(b.name, 'de'))
    return l.sort((a, b) => (dir === 'asc' ? a[key] - b[key] : b[key] - a[key]))
  }, [summary.byPlayer, sort])

  const list = typeFilter === 'all' ? seasonPenalties : seasonPenalties.filter((p) => p.type === typeFilter)

  const submit = () => {
    const name = players.find((p) => p.id === form.player_id)?.name || ''
    const data = { ...form, player_name: name, amount: parseFloat(form.amount) }
    if (editing) { updatePenalty.mutate({ id: editing.id, data }); reset() }
    else createPenalty.mutate({ ...data, type: 'manuell' })
  }
  const edit = (p) => { setEditing(p); setForm({ player_id: p.player_id, amount: String(p.amount), description: p.description || '', date: p.date || today() }); setOpen(true) }

  if (loading) return <Spinner />
  if (!isAuthenticated) {
    return (
      <div>
        <PageHeader icon={Wallet} color="from-amber-400 to-amber-600" title="Mannschaftskasse" subtitle="Strafenverwaltung & Kassenbuch" />
        <Card className="p-8 text-center">
          <Lock className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="mb-4 text-slate-600">Die Kasse ist nur für angemeldete Mitglieder sichtbar.</p>
          <Link to="/Login"><Button variant="primary"><LogIn className="h-4 w-4" />Anmelden</Button></Link>
        </Card>
      </div>
    )
  }

  return (
    <div>
      <PageHeader icon={Wallet} color="from-amber-400 to-amber-600"
        title={<>Mannschaftskasse{locked && <Badge className="bg-amber-100 text-amber-700"><Lock className="h-3 w-3" />Gesperrt</Badge>}</>}
        subtitle="Strafenverwaltung & Kassenbuch">
        <SeasonSelect value={season} onChange={setSeason} includeAllTime />
        {isAdmin && season !== 'all' && (locked ? (
          <ConfirmButton variant="outline" danger={false} confirmLabel="Entsperren" title={`Saison ${season} wieder öffnen?`} description="Die Saison wird entsperrt und Strafen können wieder bearbeitet werden." onConfirm={() => unlockMutation.mutate(season)}>
            <Unlock className="h-4 w-4" />Saison öffnen
          </ConfirmButton>
        ) : (
          <ConfirmButton variant="outline" danger={false} confirmLabel="Abschließen" title={`Saison ${season} abschließen?`}
            description="Die Saison wird gesperrt. Strafen können nicht mehr hinzugefügt oder bearbeitet werden. Das Kassenbuch läuft normal weiter. Du kannst die Saison jederzeit wieder öffnen."
            onConfirm={() => lockMutation.mutate({ season, userEmail: user?.email })}>
            <Lock className="h-4 w-4" />Saison abschließen
          </ConfirmButton>
        ))}
        {canEdit && <Button variant="primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Strafe hinzufügen</Button>}
      </PageHeader>

      <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <Card className="p-4"><p className="flex items-center gap-1.5 text-sm text-slate-500"><Coins className="h-4 w-4" />Gesamt Strafen</p><p className="text-2xl font-bold">{eur(summary.total)}</p></Card>
        <Card className="p-4"><p className="flex items-center gap-1.5 text-sm text-slate-500"><CheckCircle2 className="h-4 w-4" />Bezahlt</p><p className="text-2xl font-bold text-emerald-600">{eur(summary.paid)}</p></Card>
        <Card className="p-4"><p className="flex items-center gap-1.5 text-sm text-slate-500"><AlertTriangle className="h-4 w-4" />Offen</p><p className="text-2xl font-bold text-red-600">{eur(summary.open)}</p></Card>
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {Object.entries(summary.byType).map(([t, v]) => (
          <Card key={t} className="p-3"><Badge className={cn('border', PENALTY_TYPES[t].color)}>{PENALTY_TYPES[t].label}</Badge><p className="mt-1 text-lg font-bold">{eur(v.total)}</p><p className="text-xs text-slate-500">{v.count} Strafen</p></Card>
        ))}
      </div>

      <Tabs defaultValue="byPlayer">
        <TabsList>
          <Tab value="byPlayer"><Users className="h-4 w-4" />Nach Spieler</Tab>
          <Tab value="all">Alle Strafen</Tab>
          {isAdmin && <Tab value="cashbook"><BookOpen className="h-4 w-4" />Kassenbuch</Tab>}
          <Tab value="settings"><Settings className="h-4 w-4" />Einstellungen</Tab>
        </TabsList>

        <TabPanel value="byPlayer" className="space-y-3">
          <Select className="w-64" value={sort} onChange={setSort} options={SORTS.map(([value, label]) => ({ value, label }))} />
          {isLoading ? <Spinner /> : sorted.map((s) => (
            <PlayerPenaltyCard key={s.id} summary={s} player={players.find((p) => p.id === s.id)} penalties={seasonPenalties} payments={payments} isAdmin={canEdit}
              onTogglePaid={(p) => updatePenalty.mutate({ id: p.id, data: { paid: !p.paid } })}
              onEditPenalty={(id, data) => updatePenalty.mutateAsync({ id, data })}
              onDeletePenalty={(id) => deletePenalty.mutate(id)}
              onRecordPayment={(playerId, amount) => recordPayment.mutateAsync({ playerId, amount })}
              onEditPayment={(id, data) => editPayment.mutateAsync({ id, data })}
              onDeletePayment={(id) => deletePayment.mutate(id)} />
          ))}
        </TabPanel>

        <TabPanel value="all" className="space-y-3">
          <Select className="w-52" value={typeFilter} onChange={setTypeFilter} options={[{ value: 'all', label: 'Alle Arten' }, ...Object.entries(PENALTY_TYPES).map(([value, t]) => ({ value, label: t.label }))]} />
          <Card>
            <CardHeader><CardTitle>Strafenliste</CardTitle></CardHeader>
            <CardContent>
              {list.length === 0 ? <p className="py-8 text-center text-slate-500">Keine Strafen vorhanden</p> : (
                <Table>
                  <thead><tr><Th className="w-16">Bezahlt</Th><Th>Spieler</Th><Th>Art</Th><Th>Beschreibung</Th><Th>Datum</Th><Th className="text-right">Betrag</Th><Th /></tr></thead>
                  <tbody>
                    {list.map((p) => (
                      <tr key={p.id} className={p.paid ? 'opacity-60' : ''}>
                        <Td><Checkbox checked={p.paid} disabled={!canEdit} onChange={() => updatePenalty.mutate({ id: p.id, data: { paid: !p.paid } })} /></Td>
                        <Td><div className="flex items-center gap-2"><User className="h-4 w-4 text-slate-400" />{p.player_name}</div></Td>
                        <Td><Badge className={cn('border', PENALTY_TYPES[p.type]?.color)}>{PENALTY_TYPES[p.type]?.label}</Badge></Td>
                        <Td className="text-slate-600">{p.description || '-'}</Td>
                        <Td>{fmtDate(p.date)}</Td>
                        <Td className="text-right font-semibold">{eur(p.amount)}</Td>
                        <Td>{canEdit && <div className="flex justify-end"><Button variant="ghost" size="icon" onClick={() => edit(p)}><Edit2 className="h-4 w-4" /></Button><Button variant="ghost" size="icon" onClick={() => deletePenalty.mutate(p.id)}><Trash2 className="h-4 w-4 text-red-500" /></Button></div>}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabPanel>

        {isAdmin && <TabPanel value="cashbook"><Cashbook /></TabPanel>}
        <TabPanel value="settings"><PenaltySettingsCard isAdmin={isAdmin} /></TabPanel>
      </Tabs>

      <Dialog open={open} onClose={reset} title={editing ? 'Strafe bearbeiten' : 'Strafe hinzufügen'}
        footer={<><Button variant="outline" onClick={reset}>Abbrechen</Button><Button variant="primary" disabled={!form.player_id || !form.amount} onClick={submit}>{editing ? 'Strafe aktualisieren' : 'Strafe hinzufügen'}</Button></>}>
        <div><Label>Spieler</Label><Select value={form.player_id} placeholder="Spieler auswählen" onChange={(v) => setForm({ ...form, player_id: v })} options={seasonPlayers.map((p) => ({ value: p.id, label: p.name }))} /></div>
        <div><Label>Betrag (€)</Label><Input type="number" step="0.01" placeholder="5.00" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
        <div><Label>Beschreibung</Label><Input placeholder="Grund der Strafe" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        <div><Label>Datum</Label><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
      </Dialog>
    </div>
  )
}
