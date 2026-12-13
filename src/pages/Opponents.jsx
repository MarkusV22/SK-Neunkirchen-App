import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MapPin, Pencil, Plus, Shield, Trash2 } from 'lucide-react'
import { db } from '../lib/db'
import { useAuth } from '../lib/auth'
import { Button, Card, ConfirmButton, Dialog, Empty, Input, Label, PageHeader, Spinner, Textarea } from '../components/ui'

const EMPTY = { name: '', location: '', notes: '' }

export default function Opponents() {
  const { isAdmin } = useAuth()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const { data: list = [], isLoading } = useQuery({ queryKey: ['opponents'], queryFn: () => db.Opponent.list('name') })
  const done = () => { qc.invalidateQueries({ queryKey: ['opponents'] }); setOpen(false); setEditing(null); setForm(EMPTY) }
  const create = useMutation({ mutationFn: (d) => db.Opponent.create(d), onSuccess: done })
  const update = useMutation({ mutationFn: ({ id, data }) => db.Opponent.update(id, data), onSuccess: done })
  const remove = useMutation({ mutationFn: (id) => db.Opponent.delete(id), onSuccess: () => qc.invalidateQueries({ queryKey: ['opponents'] }) })

  const submit = () => (editing ? update.mutate({ id: editing.id, data: form }) : create.mutate(form))
  const edit = (o) => { setEditing(o); setForm({ name: o.name, location: o.location || '', notes: o.notes || '' }); setOpen(true) }

  return (
    <div>
      <PageHeader icon={Shield} color="from-cyan-400 to-cyan-600" title="Gegner & Spielorte" subtitle={`${list.length} Mannschaften`}>
        {isAdmin && <Button variant="primary" onClick={() => { setEditing(null); setForm(EMPTY); setOpen(true) }}><Plus className="h-4 w-4" />Gegner hinzufügen</Button>}
      </PageHeader>
      {isLoading ? <Spinner /> : list.length === 0 ? <Empty icon={Shield} title="Keine Gegner vorhanden" text="Lege deine ersten Gegner an" /> : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {list.map((o) => (
            <Card key={o.id} className="p-5">
              <div className="flex justify-between gap-2">
                <div>
                  <h3 className="font-semibold">{o.name}</h3>
                  <p className="mt-1 flex items-center gap-1 text-sm text-slate-500"><MapPin className="h-4 w-4" />{o.location}</p>
                  {o.notes && <p className="mt-2 text-sm text-slate-500">{o.notes}</p>}
                </div>
                {isAdmin && (
                  <div className="flex">
                    <Button variant="ghost" size="icon" onClick={() => edit(o)}><Pencil className="h-4 w-4" /></Button>
                    <ConfirmButton variant="ghost" size="icon" title="Gegner löschen?" description={`${o.name} wird gelöscht. Diese Aktion kann nicht rückgängig gemacht werden.`} onConfirm={() => remove.mutate(o.id)}>
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </ConfirmButton>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} title={editing ? 'Gegner bearbeiten' : 'Neuer Gegner'}
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Abbrechen</Button><Button variant="primary" disabled={!form.name || !form.location} onClick={submit}>{editing ? 'Aktualisieren' : 'Hinzufügen'}</Button></>}>
        <div><Label>Mannschaftsname</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="z.B. KC Musterstadt" /></div>
        <div><Label>Spielort / Kegelbahn</Label><Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="z.B. Kegelhalle Musterstadt" /></div>
        <div><Label>Notizen (optional)</Label><Textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Zusätzliche Informationen..." /></div>
      </Dialog>
    </div>
  )
}
