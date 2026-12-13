// Saison läuft von Juli bis Juni ("2026/2027")
const startYear = (d = new Date()) => (d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1)

export const currentSeason = () => {
  const y = startYear()
  return `${y}/${y + 1}`
}

export const seasonForDate = (date) => {
  if (!date) return currentSeason()
  const y = startYear(new Date(date))
  return `${y}/${y + 1}`
}

export const allSeasons = () => {
  const last = startYear() + 1
  const out = []
  for (let y = 2025; y <= last; y++) out.push(`${y}/${y + 1}`)
  return out.reverse()
}

export const today = () => new Date().toISOString().split('T')[0]
