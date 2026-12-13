import { allSeasons } from '../lib/season'
import { Select } from './ui'

export default function SeasonSelect({ value, onChange, includeAllTime = false, className = 'w-40' }) {
  const options = [...(includeAllTime ? [{ value: 'all', label: 'Alle Zeiten' }] : []), ...allSeasons()]
  return <Select className={className} value={value} onChange={onChange} options={options} />
}
