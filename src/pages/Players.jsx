import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Calendar, Camera, Pencil, Plus, Save, Search, Trash2, User, Users, X } from 'lucide-react'
import { db, uploadFile } from '../lib/db'
import { useAuth } from '../lib/auth'
import Flag from '../components/Flag'
import { Badge, Button, Card, Checkbox, ConfirmButton, Dialog, Empty, Input, Label, PageHeader, Spinner, Tab, Tabs, TabsList } from '../components/ui'

const age = (d) => {
  if (!d) return null
  const now = new Date(), b = new Date(d)
  let a = now.getFullYear() - b.getFullYear()
  const m = now.getMonth() - b.getMonth()
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) a--
  return a
}
const dateDE = (d) => new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })

function memberState(p) {
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const since = p.member_since ? new Date(p.member_since) : null
  const until = p.member_until ? new Date(p.member_until) : null
  return since && since > today ? 'pending' : until && until < today ? 'former' : 'active'
}

function PlayerCard({ player: p, onEdit, onDelete }) {
  const a = age(p.birthdate)
  const st = memberState(p)
  return (
    <Card className="p-5">
      <div className="flex gap-4">
        {p.photo_url ? <img src={p.photo_url} alt={p.name} className="h-16 w-16 rounded-xl object-cover" />
          : <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-slate-100"><User className="h-8 w-8 text-slate-400" /></div>}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="font-semibold">{p.name}</h3>
            {p.is_non_player && <Badge className="bg-slate-200">Kein Spieler</Badge>}
            {p.is_substitute && !p.is_non_player && <Badge className="bg-violet-50 text-violet-700">Ergänzungsspieler</Badge>}
            {st === 'former' && <Badge className="bg-slate-200 text-slate-600">Ehemaliger</Badge>}
            {st === 'pending' && <Badge className="bg-blue-50 text-blue-700">Beitritt ab {dateDE(p.member_since)}</Badge>}
            {st === 'active' && p.member_until && <Badge className="bg-amber-50 text-amber-700">Austritt {dateDE(p.member_until)}</Badge>}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {a !== null && <Badge>{a} Jahre</Badge>}
            {p.nationality && <Flag country={p.nationality} />}
            {p.member_since && <Badge><Calendar className="h-3 w-3" />seit {new Date(p.member_since).getFullYear()}{p.member_until && ` - ${new Date(p.member_until).getFullYear()}`}</Badge>}
          </div>
        </div>
        {(onEdit || onDelete) && (
          <div className="flex flex-col">
            {onEdit && <Button variant="ghost" size="icon" onClick={() => onEdit(p)}><Pencil className="h-4 w-4" /></Button>}
            {onDelete && (
              <ConfirmButton variant="ghost" size="icon" title="Spieler löschen?" description={`Möchtest du ${p.name} wirklich aus der Mannschaft entfernen? Diese Aktion kann nicht rückgängig gemacht werden.`} onConfirm={() => onDelete(p)}>
                <Trash2 className="h-4 w-4 text-red-500" />
              </ConfirmButton>
            )}
          </div>
        )}
      </div>
    </Card>
  )
}

const EMPTY = { name: '', birthdate: '', nationality: '', photo_url: '', member_since: '', member_until: '', is_non_player: false, is_substitute: false }

function PlayerForm({ player, onSave, onCancel }) {
  const [f, setF] = useState(EMPTY)
  const [uploading, setUploading] = useState(false)
  useEffect(() => {
    setF(player ? Object.fromEntries(Object.keys(EMPTY).map((k) => [k, k === 'is_non_player' || k === 'is_substitute' ? !!player[k] : player[k] || ''])) : EMPTY)
  }, [player])

  const upload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try { setF((x) => ({ ...x, photo_url: '' })); const url = await uploadFile(file, 'players'); setF((x) => ({ ...x, photo_url: url })) }
    catch (err) { alert(`Upload fehlgeschlagen: ${err.message}`) }
    setUploading(false)
  }

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSave({ ...f, member_until: f.member_until || null, active: true }) }}>
      <div className="flex items-center gap-4">
        {f.photo_url ? <img src={f.photo_url} alt="Spielerfoto" className="h-20 w-20 rounded-xl object-cover" />
          : <div className="flex h-20 w-20 items-center justify-center rounded-xl bg-slate-100"><Camera className="h-8 w-8 text-slate-400" /></div>}
        <div className="space-y-2">
          <Label>Spielerfoto</Label>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={uploading} onClick={() => document.getElementById('photo-upload').click()}>{uploading ? 'Lädt...' : 'Foto hochladen'}</Button>
            {f.photo_url && <Button variant="ghost" size="sm" onClick={() => setF({ ...f, photo_url: '' })}>Entfernen</Button>}
          </div>
          <input id="photo-upload" type="file" accept="image/*" className="hidden" onChange={upload} />
        </div>
      </div>
      <div><Label>Name *</Label><Input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Max Mustermann" /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label>Geburtsdatum</Label><Input type="date" value={f.birthdate} onChange={(e) => setF({ ...f, birthdate: e.target.value })} /></div>
        <div><Label>Nationalität</Label><Input value={f.nationality} onChange={(e) => setF({ ...f, nationality: e.target.value })} placeholder="Österreich" /></div>
        <div><Label>Eintrittsdatum</Label><Input type="date" value={f.member_since} onChange={(e) => setF({ ...f, member_since: e.target.value })} /></div>
        <div><Label>Austrittsdatum</Label><Input type="date" value={f.member_until} onChange={(e) => setF({ ...f, member_until: e.target.value })} /></div>
      </div>
      <p className="text-xs text-slate-500">Zukünftige Daten werden automatisch berücksichtigt: Spieler gelten erst ab dem Eintrittsdatum als aktiv und ab dem Austrittsdatum als ehemalig.</p>
      <label className="flex items-start gap-2 rounded-lg bg-slate-50 p-3">
        <Checkbox checked={f.is_non_player} onChange={(v) => setF({ ...f, is_non_player: v, is_substitute: v ? false : f.is_substitute })} className="mt-0.5" />
        <span><span className="text-sm font-medium">Kein Spieler</span><br /><span className="text-xs text-slate-500">Nimmt nicht an Spielen teil und erhält keine automatischen Strafen. Manuelle Strafen sind weiterhin möglich.</span></span>
      </label>
      <label className="flex items-start gap-2 rounded-lg bg-slate-50 p-3">
        <Checkbox checked={f.is_substitute} onChange={(v) => setF({ ...f, is_substitute: v, is_non_player: v ? false : f.is_non_player })} className="mt-0.5" />
        <span><span className="text-sm font-medium">Ergänzungsspieler</span><br /><span className="text-xs text-slate-500">Spielt mit und zahlt nur persönliche Strafen (z. B. Fehlwürfe, Bahnen unter 140), aber keine Mannschaftsstrafen wie „Mannschaft unter der Neuner-Schwelle“.</span></span>
      </label>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel}><X className="h-4 w-4" />Abbrechen</Button>
        <Button type="submit" variant="primary"><Save className="h-4 w-4" />Speichern</Button>
      </div>
    </form>
  )
}

// Solange supabase/ergaenzungsspieler.sql nicht ausgeführt ist, fehlt die Spalte is_substitute.
// Dann ohne sie speichern, damit die übrigen Änderungen nicht verloren gehen.
async function withSubstituteFallback(data, save) {
  try { return await save(data) } catch (err) {
    if (!String(err?.message).includes('is_substitute')) throw err
    const { is_substitute, ...rest } = data
    const res = await save(rest)
    if (is_substitute) alert('Gespeichert, aber ohne „Ergänzungsspieler“: In Supabase fehlt noch die Spalte. Bitte supabase/ergaenzungsspieler.sql im SQL Editor ausführen.')
    return res
  }
}

export default function Players() {
  const { isAdmin } = useAuth()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [search, setSearch] = useState('')
  const [tab, setTab] = useState('active')
  const { data: players = [], isLoading } = useQuery({ queryKey: ['players'], queryFn: () => db.Player.list() })
  const refresh = () => qc.invalidateQueries({ queryKey: ['players'] })
  const onError = (err) => alert(`Speichern fehlgeschlagen: ${err.message}`)
  const create = useMutation({ mutationFn: (d) => withSubstituteFallback(d, (x) => db.Player.create(x)), onSuccess: () => { refresh(); setOpen(false) }, onError })
  const update = useMutation({ mutationFn: ({ id, data }) => withSubstituteFallback(data, (x) => db.Player.update(id, x)), onSuccess: () => { refresh(); setOpen(false); setEditing(null) }, onError })
  const remove = useMutation({ mutationFn: (id) => db.Player.delete(id), onSuccess: refresh })

  const active = players.filter((p) => memberState(p) !== 'former').length
  const former = players.length - active
  const list = players
    .filter((p) => p.name?.toLowerCase().includes(search.toLowerCase()))
    .filter((p) => (tab === 'active' ? memberState(p) !== 'former' : tab === 'former' ? memberState(p) === 'former' : true))
    .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'de'))

  return (
    <div>
      <PageHeader icon={Users} color="from-emerald-400 to-emerald-600" title="Spieler" subtitle={`${active} aktive, ${former} ehemalige`}>
        {isAdmin && <Button variant="primary" onClick={() => { setEditing(null); setOpen(true) }}><Plus className="h-4 w-4" />Spieler hinzufügen</Button>}
      </PageHeader>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onChange={setTab}>
          <TabsList><Tab value="active">Aktive ({active})</Tab><Tab value="former">Ehemalige ({former})</Tab><Tab value="all">Alle ({players.length})</Tab></TabsList>
        </Tabs>
        <div className="relative sm:w-72">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <Input className="pl-9" placeholder="Spieler suchen..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>
      {isLoading ? <Spinner /> : list.length === 0
        ? <Empty icon={Users} title="Keine Spieler gefunden" text={tab === 'active' ? 'Keine aktiven Spieler' : tab === 'former' ? 'Keine ehemaligen Spieler' : 'Füge deinen ersten Spieler hinzu'} />
        : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {list.map((p) => <PlayerCard key={p.id} player={p} onEdit={isAdmin ? (x) => { setEditing(x); setOpen(true) } : null} onDelete={isAdmin ? (x) => remove.mutate(x.id) : null} />)}
          </div>
        )}
      <Dialog open={open} onClose={() => { setOpen(false); setEditing(null) }} title={editing ? 'Spieler bearbeiten' : 'Neuer Spieler'}>
        <PlayerForm player={editing} onCancel={() => { setOpen(false); setEditing(null) }}
          onSave={(d) => (editing ? update.mutate({ id: editing.id, data: d }) : create.mutate(d))} />
      </Dialog>
    </div>
  )
}
