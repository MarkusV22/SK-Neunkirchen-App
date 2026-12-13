import { useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Trophy } from 'lucide-react'
import { db } from '../lib/db'
import { applyGamePenalties } from '../lib/penalties'
import { currentSeason } from '../lib/season'
import GameForm from '../components/GameForm'
import BackLink from '../components/BackLink'
import { PageHeader } from '../components/ui'

export default function NewGame() {
  const nav = useNavigate()
  const qc = useQueryClient()
  const [params] = useSearchParams()
  const season = params.get('season') && params.get('season') !== 'all' ? params.get('season') : currentSeason()
  const gameId = useRef(null)
  const finished = useRef(false)
  const { data: players = [] } = useQuery({ queryKey: ['players'], queryFn: () => db.Player.list() })

  const upsert = async (data) => {
    if (gameId.current) await db.Game.update(gameId.current, data)
    else gameId.current = (await db.Game.create(data)).id
    return gameId.current
  }

  const autosave = useMutation({ mutationFn: upsert, onSuccess: () => qc.invalidateQueries({ queryKey: ['games'] }) })
  const save = useMutation({
    mutationFn: async (data) => {
      const id = await upsert(data)
      await applyGamePenalties(id, data, players)
    },
    onSuccess: () => {
      ;['games', 'penalties', 'players'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))
      nav('/Games')
    },
    onError: (e) => alert(`Speichern fehlgeschlagen: ${e.message}`),
  })

  return (
    <div className="max-w-4xl">
      <PageHeader back={<BackLink to="/Games" />} icon={Trophy} color="from-blue-400 to-blue-600" title="Neues Spiel" subtitle="Erfasse die Ergebnisse" />
      <GameForm defaultSeason={season} isLoading={save.isPending}
        onSave={(d) => { finished.current = true; save.mutate(d) }}
        onAutosave={(d) => { if (!finished.current) return autosave.mutateAsync(d) }}
        onCancel={() => nav('/Games')} />
    </div>
  )
}
