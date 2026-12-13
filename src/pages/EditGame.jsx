import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil } from 'lucide-react'
import { db } from '../lib/db'
import { applyGamePenalties } from '../lib/penalties'
import GameForm from '../components/GameForm'
import BackLink from '../components/BackLink'
import { Button, PageHeader, Spinner } from '../components/ui'

export default function EditGame() {
  const [params] = useSearchParams()
  const id = params.get('id')
  const nav = useNavigate()
  const qc = useQueryClient()
  const { data: players = [] } = useQuery({ queryKey: ['players'], queryFn: () => db.Player.list() })
  const { data: game, isLoading } = useQuery({ queryKey: ['game', id], queryFn: () => db.Game.get(id), enabled: !!id })

  const persist = async (data) => {
    await db.Game.update(id, data)
    if (data.status === 'gespielt') await applyGamePenalties(id, data, players)
  }
  const refresh = () => ['games', 'penalties', 'players'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))
  const autosave = useMutation({ mutationFn: persist, onSuccess: refresh })
  const save = useMutation({
    mutationFn: persist,
    onSuccess: () => { refresh(); qc.invalidateQueries({ queryKey: ['game', id] }); nav(`/GameDetail?id=${id}`) },
    onError: (e) => alert(`Speichern fehlgeschlagen: ${e.message}`),
  })

  if (isLoading) return <Spinner />
  if (!game) return <div className="py-16 text-center"><p className="mb-4 text-slate-500">Spiel nicht gefunden</p><Button onClick={() => nav('/Games')}>Zurück zu Spielen</Button></div>

  return (
    <div className="max-w-4xl">
      <PageHeader back={<BackLink to={`/GameDetail?id=${id}`} />} icon={Pencil} color="from-blue-400 to-blue-600" title="Spiel bearbeiten" subtitle={`vs. ${game.opponent || 'Unbekannt'}`} />
      <GameForm game={game} isLoading={save.isPending} onSave={(d) => save.mutate(d)} onAutosave={(d) => autosave.mutateAsync(d)} onCancel={() => nav(`/GameDetail?id=${id}`)} />
    </div>
  )
}
