import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { db } from './db'
import { today } from './season'

export function useSeasonLocks() {
  const qc = useQueryClient()
  const { data: locks = [] } = useQuery({ queryKey: ['season-locks'], queryFn: () => db.SeasonLock.list() })
  const isSeasonLocked = (s) => locks.some((l) => l.season === s)
  const done = () => qc.invalidateQueries({ queryKey: ['season-locks'] })
  const lockMutation = useMutation({
    mutationFn: ({ season, userEmail }) => db.SeasonLock.create({ season, locked_at: today(), locked_by: userEmail }),
    onSuccess: done,
  })
  const unlockMutation = useMutation({
    mutationFn: async (season) => {
      const l = locks.find((x) => x.season === season)
      if (l) await db.SeasonLock.delete(l.id)
    },
    onSuccess: done,
  })
  return { locks, isSeasonLocked, lockMutation, unlockMutation }
}
