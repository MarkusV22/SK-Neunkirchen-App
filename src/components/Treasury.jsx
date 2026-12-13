// Bausteine der Mannschaftskasse: Strafen je Spieler, Kassenbuch, Strafenhöhen
import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, BookOpen, CheckCircle2, ChevronDown, ChevronUp, Coins, Edit2, Plus, Save, Settings, Trash2, TrendingDown, TrendingUp, User, Wallet, X } from 'lucide-react'
import { db } from '../lib/db'
import { CASHBOOK_CATEGORIES, PENALTY_TYPES } from '../lib/constants'
import { eur, fmtDate } from '../lib/format'
import { DEFAULT_PENALTY_SETTINGS } from '../lib/penalties'
import { currentSeason, today } from '../lib/season'
import { useAutosave } from '../lib/useAutosave'
import SeasonSelect from './SeasonSelect'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Checkbox, Dialog, Input, Label, SaveStatus, Select, Table, Td, Textarea, Th, cn } from './ui'

// Inline-Bearbeitung mit Autosave (für Strafen und Zahlungen)
function useInlineEdit(save) {
  const [edit, setEdit] = useState(null)
  const sig = useRef('')
  const ref = useRef(null)
  ref.current = async () => { if (edit) await save(edit) }
  const { schedule, status } = useAutosave(() => ref.current())
  useEffect(() => {
    if (!edit) { sig.current = ''; return }
    const s = JSON.stringify(edit)
    if (s !== sig.current) { const first = !sig.current; sig.current = s; if (!first) schedule() }
  }, [edit])
  return { edit, setEdit, status }
}

export function PlayerPenaltyCard({ summary, player, penalties, payments, isAdmin, onTogglePaid, onEditPenalty, onDeletePenalty, onRecordPayment, onEditPayment, onDeletePayment }) {
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState('')
  const own = penalties.filter((p) => p.player_id === summary.id)
  const unpaid = own.filter((p) => !p.paid)
  const paid = own.filter((p) => p.paid)
  const pays = payments.filter((p) => p.player_id === summary.id)
  const balance = player?.balance || 0
  const byType = own.reduce((a, p) => { a[p.type] ||= { total: 0, count: 0 }; a[p.type].total += p.amount || 0; a[p.type].count++; return a }, {})

  const pen = useInlineEdit(async (e) => { const v = parseFloat(e.amount); if (!isNaN(v)) await onEditPenalty(e.id, { amount: v, description: e.description }) })
  const pay = useInlineEdit(async (e) => { const v = parseFloat(e.amount); if (!isNaN(v)) await onEditPayment(e.id, { amount: v, date: e.date }) })

  const deposit = async () => {
    const v = parseFloat(amount)
    if (!v || v <= 0) return
    await onRecordPayment(player.id, v)
    setAmount('')
  }

  return (
    <Card>
      <button type="button" className="w-full p-4 text-left" onClick={() => setOpen(!open)}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-amber-100 p-2"><User className="h-5 w-5 text-amber-700" /></div>
            <div>
              <h3 className="font-semibold">{summary.name}</h3>
              <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
                <span className="text-slate-500">{own.length} Strafen</span>
                {summary.open > 0 && <Badge className="bg-red-100 text-red-700">{eur(summary.open)} offen</Badge>}
                {summary.paid > 0 && <Badge className="bg-emerald-100 text-emerald-700">{eur(summary.paid)} bezahlt</Badge>}
                {balance > 0 && <Badge className="bg-blue-100 text-blue-700">{eur(balance)} Guthaben</Badge>}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right"><p className="text-lg font-bold">{eur(summary.total)}</p><p className="text-xs text-slate-500">Gesamt</p></div>
            {open ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
          </div>
        </div>
      </button>
      {open && (
        <div className="space-y-4 border-t border-slate-100 p-4">
          <div>
            <p className="mb-2 text-sm font-medium text-slate-600">Aufschlüsselung nach Art</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(byType).map(([t, v]) => <Badge key={t} className={cn('border', PENALTY_TYPES[t]?.color)}>{PENALTY_TYPES[t]?.label || t}: {v.count}x = {eur(v.total)}</Badge>)}
            </div>
          </div>

          {isAdmin && unpaid.length > 0 && (
            <div className="rounded-xl bg-emerald-50 p-3 space-y-2">
              <p className="flex items-center gap-2 text-sm font-medium"><Coins className="h-4 w-4" />Einzahlung verbuchen</p>
              {balance > 0 && <p className="text-sm">Aktuelles Guthaben: <span className="font-semibold">{eur(balance)}</span></p>}
              <div className="flex gap-2">
                <Input type="number" step="0.01" placeholder="Betrag eingeben..." value={amount} onChange={(e) => setAmount(e.target.value)} />
                <Button variant="primary" disabled={!amount || parseFloat(amount) <= 0} onClick={deposit}><Save className="h-4 w-4" />Einzahlen</Button>
              </div>
              {amount && parseFloat(amount) + balance > summary.open && <p className="text-xs text-emerald-700">Neues Guthaben: {eur(parseFloat(amount) + balance - summary.open)}</p>}
            </div>
          )}
          {isAdmin && balance > 0 && unpaid.length === 0 && (
            <div className="rounded-xl bg-blue-50 p-3 text-sm"><p className="font-medium">Guthaben: {eur(balance)}</p><p className="text-xs text-slate-500">Wird bei den nächsten Strafen automatisch abgezogen</p></div>
          )}

          {unpaid.length > 0 && (
            <div>
              <p className="mb-2 flex items-center gap-2 text-sm font-medium text-red-700"><AlertTriangle className="h-4 w-4" />Offene Strafen ({unpaid.length})</p>
              <div className="space-y-2">
                {unpaid.map((p) => pen.edit?.id === p.id ? (
                  <div key={p.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-2">
                    <Input className="h-8 w-24" type="number" step="0.01" value={pen.edit.amount} onChange={(e) => pen.setEdit({ ...pen.edit, amount: e.target.value })} />
                    <Input className="h-8 flex-1" value={pen.edit.description} placeholder="Beschreibung" onChange={(e) => pen.setEdit({ ...pen.edit, description: e.target.value })} />
                    <SaveStatus status={pen.status} />
                    <Button size="icon" variant="ghost" onClick={() => { onEditPenalty(p.id, { amount: parseFloat(pen.edit.amount), description: pen.edit.description }); pen.setEdit(null) }}><Save className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => pen.setEdit(null)}><X className="h-4 w-4" /></Button>
                  </div>
                ) : (
                  <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg bg-red-50/50 p-2">
                    <div>
                      <div className="flex items-center gap-2"><Badge className={cn('border', PENALTY_TYPES[p.type]?.color)}>{PENALTY_TYPES[p.type]?.label}</Badge><span className="text-xs text-slate-500">{fmtDate(p.date)}</span></div>
                      {p.description && <p className="mt-1 text-xs text-slate-600">{p.description}</p>}
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="font-semibold">{eur(p.amount)}</span>
                      {isAdmin && <>
                        <Button size="icon" variant="ghost" onClick={() => pen.setEdit({ id: p.id, amount: String(p.amount ?? ''), description: p.description || '' })}><Edit2 className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" onClick={() => onDeletePenalty(p.id)}><Trash2 className="h-4 w-4 text-red-500" /></Button>
                      </>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {pays.length > 0 && (
            <div>
              <p className="mb-2 flex items-center gap-2 text-sm font-medium text-blue-700"><Coins className="h-4 w-4" />Zahlungseingänge ({pays.length})</p>
              <div className="space-y-2">
                {pays.map((p) => pay.edit?.id === p.id ? (
                  <div key={p.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-2">
                    <Input className="h-8 w-24" type="number" step="0.01" value={pay.edit.amount} onChange={(e) => pay.setEdit({ ...pay.edit, amount: e.target.value })} />
                    <Input className="h-8 w-40" type="date" value={pay.edit.date} onChange={(e) => pay.setEdit({ ...pay.edit, date: e.target.value })} />
                    <SaveStatus status={pay.status} />
                    <Button size="icon" variant="ghost" onClick={() => { onEditPayment(p.id, { amount: parseFloat(pay.edit.amount), date: pay.edit.date }); pay.setEdit(null) }}><Save className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => pay.setEdit(null)}><X className="h-4 w-4" /></Button>
                  </div>
                ) : (
                  <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg bg-blue-50/50 p-2">
                    <div>
                      <div className="flex items-center gap-2"><Badge className="border border-blue-200 bg-blue-50 text-blue-700">Einzahlung</Badge><span className="text-xs text-slate-500">{fmtDate(p.date)}</span></div>
                      {p.description && <p className="mt-1 text-xs text-slate-600">{p.description}</p>}
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="font-semibold">{eur(p.amount)}</span>
                      {isAdmin && <>
                        <Button size="icon" variant="ghost" onClick={() => pay.setEdit({ id: p.id, amount: String(p.amount ?? ''), date: p.date || today() })}><Edit2 className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" onClick={() => onDeletePayment(p.id)}><Trash2 className="h-4 w-4 text-red-500" /></Button>
                      </>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {paid.length > 0 && (
            <div>
              <p className="mb-2 flex items-center gap-2 text-sm font-medium text-emerald-700"><CheckCircle2 className="h-4 w-4" />Bezahlte Strafen ({paid.length})</p>
              <div className="space-y-2">
                {paid.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg bg-emerald-50/50 p-2 opacity-80">
                    <div className="flex items-center gap-2">
                      <Checkbox checked disabled={!isAdmin} onChange={() => isAdmin && onTogglePaid(p)} />
                      <div>
                        <div className="flex items-center gap-2"><Badge className={cn('border', PENALTY_TYPES[p.type]?.color)}>{PENALTY_TYPES[p.type]?.label}</Badge><span className="text-xs text-slate-500">{fmtDate(p.date)}</span></div>
                        {p.description && <p className="mt-1 text-xs text-slate-600">{p.description}</p>}
                      </div>
                    </div>
                    <span className="font-semibold">{eur(p.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  )
}

const EMPTY_ENTRY = () => ({ date: today(), type: 'einnahme', category: 'sonstiges', description: '', amount: '' })

export function Cashbook() {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_ENTRY())
  const { data: entries = [], isLoading } = useQuery({ queryKey: ['cashbook'], queryFn: () => db.CashbookEntry.list('-date') })
  const { data: payments = [] } = useQuery({ queryKey: ['payments'], queryFn: () => db.Payment.list('-date') })
  const reset = () => { setOpen(false); setEditing(null); setForm(EMPTY_ENTRY()) }
  const refresh = () => qc.invalidateQueries({ queryKey: ['cashbook'] })
  const create = useMutation({ mutationFn: (d) => db.CashbookEntry.create(d), onSuccess: () => { refresh(); reset() } })
  const update = useMutation({ mutationFn: ({ id, data }) => db.CashbookEntry.update(id, data), onSuccess: () => { refresh(); reset() } })
  const remove = useMutation({ mutationFn: (id) => db.CashbookEntry.delete(id), onSuccess: refresh })

  // Autosave beim Bearbeiten eines bestehenden Eintrags
  const sig = useRef('')
  const saveRef = useRef(null)
  saveRef.current = async () => { const v = parseFloat(form.amount); if (editing && !isNaN(v)) { await db.CashbookEntry.update(editing.id, { ...form, amount: v }); refresh() } }
  const { schedule, status } = useAutosave(() => saveRef.current())
  useEffect(() => {
    if (!editing || !open) { sig.current = ''; return }
    const s = JSON.stringify(form)
    if (s !== sig.current) { const first = !sig.current; sig.current = s; if (!first) schedule() }
  }, [form, editing, open])

  const sums = useMemo(() => {
    const pay = payments.reduce((a, p) => a + (p.amount || 0), 0)
    const inc = entries.filter((e) => e.type === 'einnahme').reduce((a, e) => a + (e.amount || 0), 0)
    const exp = entries.filter((e) => e.type === 'ausgabe').reduce((a, e) => a + (e.amount || 0), 0)
    return { pay, inc, exp, totalIncome: inc + pay, balance: inc + pay - exp }
  }, [entries, payments])

  const submit = () => {
    const data = { ...form, amount: parseFloat(form.amount) }
    editing ? update.mutate({ id: editing.id, data }) : create.mutate(data)
  }
  const edit = (e) => {
    setEditing(e)
    setForm({ date: e.date || today(), type: e.type, category: e.category || 'sonstiges', description: e.description || '', amount: String(e.amount ?? '') })
    setOpen(true)
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <Card className="p-4"><p className="flex items-center gap-1.5 text-sm text-slate-500"><Wallet className="h-4 w-4" />Kassenstand</p><p className={cn('text-2xl font-bold', sums.balance < 0 && 'text-red-600')}>{eur(sums.balance)}</p></Card>
        <Card className="p-4"><p className="flex items-center gap-1.5 text-sm text-slate-500"><TrendingUp className="h-4 w-4" />Einnahmen</p><p className="text-2xl font-bold text-emerald-600">{eur(sums.totalIncome)}</p><p className="text-xs text-slate-500">{eur(sums.pay)} Einzahlungen, {eur(sums.inc)} Sonstiges</p></Card>
        <Card className="p-4"><p className="flex items-center gap-1.5 text-sm text-slate-500"><TrendingDown className="h-4 w-4" />Ausgaben</p><p className="text-2xl font-bold text-red-600">{eur(sums.exp)}</p></Card>
        <Card className="flex items-center justify-center p-4"><Button variant="primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Eintrag hinzufügen</Button></Card>
      </div>
      <Card>
        <CardHeader><CardTitle><BookOpen className="h-5 w-5" />Kassenbuch</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? null : entries.length === 0 ? <p className="py-8 text-center text-slate-500">Noch keine Einträge im Kassenbuch</p> : (
            <Table>
              <thead><tr><Th>Datum</Th><Th>Art</Th><Th>Kategorie</Th><Th>Beschreibung</Th><Th className="text-right">Betrag</Th><Th /></tr></thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id}>
                    <Td>{fmtDate(e.date)}</Td>
                    <Td>{e.type === 'einnahme' ? <Badge className="bg-emerald-100 text-emerald-700"><TrendingUp className="h-3 w-3" />Einnahme</Badge> : <Badge className="bg-red-100 text-red-700"><TrendingDown className="h-3 w-3" />Ausgabe</Badge>}</Td>
                    <Td><Badge className={CASHBOOK_CATEGORIES[e.category]?.color}>{CASHBOOK_CATEGORIES[e.category]?.label || e.category}</Badge></Td>
                    <Td className="text-slate-600">{e.description || '-'}</Td>
                    <Td className={cn('text-right font-semibold', e.type === 'einnahme' ? 'text-emerald-600' : 'text-red-600')}>{e.type === 'einnahme' ? '+' : '-'}{eur(e.amount)}</Td>
                    <Td><div className="flex justify-end"><Button variant="ghost" size="icon" onClick={() => edit(e)}><Edit2 className="h-4 w-4" /></Button><Button variant="ghost" size="icon" onClick={() => remove.mutate(e.id)}><Trash2 className="h-4 w-4 text-red-500" /></Button></div></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Dialog open={open} onClose={reset} title={editing ? 'Eintrag bearbeiten' : 'Kassenbuch-Eintrag hinzufügen'}
        footer={<>
          {editing && <SaveStatus status={status} />}
          <Button variant="outline" onClick={reset}>Abbrechen</Button>
          <Button variant={form.type === 'einnahme' ? 'primary' : 'destructive'} disabled={!form.amount} onClick={submit}>{editing ? 'Eintrag aktualisieren' : 'Eintrag hinzufügen'}</Button>
        </>}>
        <div>
          <Label>Art</Label>
          <div className="grid grid-cols-2 gap-2">
            <Button variant={form.type === 'einnahme' ? 'primary' : 'outline'} className="justify-center" onClick={() => setForm({ ...form, type: 'einnahme' })}><TrendingUp className="h-4 w-4" />Einnahme</Button>
            <Button variant={form.type === 'ausgabe' ? 'destructive' : 'outline'} className="justify-center" onClick={() => setForm({ ...form, type: 'ausgabe' })}><TrendingDown className="h-4 w-4" />Ausgabe</Button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><Label>Datum</Label><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
          <div><Label>Betrag (€)</Label><Input type="number" step="0.01" placeholder="0.00" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
        </div>
        <div><Label>Kategorie</Label><Select value={form.category} onChange={(v) => setForm({ ...form, category: v })} options={Object.entries(CASHBOOK_CATEGORIES).map(([value, c]) => ({ value, label: c.label }))} /></div>
        <div><Label>Beschreibung</Label><Textarea rows={2} placeholder="Optionale Beschreibung" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
      </Dialog>
    </div>
  )
}

export function PenaltySettingsCard({ isAdmin }) {
  const qc = useQueryClient()
  const [season, setSeason] = useState(currentSeason())
  const [form, setForm] = useState(DEFAULT_PENALTY_SETTINGS)
  const { data: all = [] } = useQuery({ queryKey: ['penalty-settings'], queryFn: () => db.PenaltySettings.list() })
  const existing = all.find((s) => s.season === season)
  useEffect(() => {
    setForm(existing ? Object.fromEntries(Object.keys(DEFAULT_PENALTY_SETTINGS).map((k) => [k, Number(existing[k] ?? DEFAULT_PENALTY_SETTINGS[k])])) : DEFAULT_PENALTY_SETTINGS)
  }, [existing?.id, season])
  const save = useMutation({
    mutationFn: () => (existing ? db.PenaltySettings.update(existing.id, { ...form, season }) : db.PenaltySettings.create({ ...form, season })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['penalty-settings'] }),
  })
  const field = (k, label, unit = '€', step = '0.01') => (
    <div>
      <Label>{label}</Label>
      <div className="flex items-center gap-2">
        <Input type="number" step={step} value={form[k]} disabled={!isAdmin} onChange={(e) => setForm({ ...form, [k]: parseFloat(e.target.value) || 0 })} />
        <span className="text-sm text-slate-500">{unit}</span>
      </div>
    </div>
  )
  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle><Settings className="h-5 w-5" />Strafenhöhen</CardTitle>
        <SeasonSelect value={season} onChange={setSeason} />
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800"><strong>Hinweis:</strong> Die Strafenhöhen gelten pro Saison und werden beim Speichern eines Spielberichts angewendet.</p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {field('fehlwurf_amount', 'Fehlwurf (pro Fehlwurf)')}
          {field('bahn_unter_140_amount', 'Bahn unter 140 (pro Bahn)')}
          {field('keine_100_neuner_amount', 'Zu wenige Neuner – Strafe pro Spieler')}
          <div>
            {field('keine_100_neuner_threshold', 'Zu wenige Neuner – Schwellenwert', 'Neuner', '1')}
            <p className="mt-1 text-xs text-slate-500">Erreicht die Mannschaft in einem Spiel weniger Neuner als dieser Wert, wird die Strafe fällig.</p>
          </div>
        </div>
        {isAdmin && <div className="flex justify-end"><Button variant="primary" disabled={save.isPending} onClick={() => save.mutate()}><Save className="h-4 w-4" />Einstellungen speichern</Button></div>}
      </CardContent>
    </Card>
  )
}
