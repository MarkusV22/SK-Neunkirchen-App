// Eingabe der Einzelergebnisse eines Spielers, optional mit Einwechslung
import { useState } from 'react'
import { ArrowRightLeft, User, UserPlus } from 'lucide-react'
import { Badge, Card, CardContent, Checkbox, Input, Label, Select } from './ui'

const FIELDS_FULL = [
  { key: 'volle', label: 'Volle' }, { key: 'abraeumen', label: 'Abräumen' }, { key: 'gesamt', label: 'Gesamt', disabled: true },
  { key: 'fehlwurf', label: 'Fehlwurf' }, { key: 'neuner', label: '9er' }, { key: 'satzpunkte', label: 'SP', step: '0.5' },
  { key: 'mannschaftspunkte', label: 'MP' }, { key: 'bahnen_unter_140', label: '<140' },
]
const FIELDS_KEGEL = FIELDS_FULL.filter((f) => !['satzpunkte', 'mannschaftspunkte'].includes(f.key))
const EMPTY_SUB = { volle: 0, abraeumen: 0, gesamt: 0, fehlwurf: 0, neuner: 0, satzpunkte: 0, mannschaftspunkte: 0, bahnen_unter_140: 0 }

const parse = (v) => (v === '' ? 0 : parseFloat(v) || 0)
const withGesamt = (r, key) => (key === 'volle' || key === 'abraeumen' ? { ...r, gesamt: (r.volle || 0) + (r.abraeumen || 0) } : r)

function Fields({ fields, values, onField }) {
  return (
    <div className="grid grid-cols-4 gap-2 md:grid-cols-8">
      {fields.map(({ key, label, disabled, step }) => (
        <div key={key}>
          <Label className="text-xs">{label}</Label>
          <Input type="number" min="0" step={step || '1'} disabled={disabled} className="h-9 px-2 text-center"
            value={values?.[key] || ''} onChange={(e) => onField(key, e.target.value)} />
        </div>
      ))}
    </div>
  )
}

export default function PlayerResultInput({ player, result, onChange, allPlayers, selectedPlayerIds, kegelOnly }) {
  const [sub, setSub] = useState(!!result.substitution_player_id)
  const fields = kegelOnly ? FIELDS_KEGEL : FIELDS_FULL
  const candidates = (allPlayers || []).filter((p) => !selectedPlayerIds?.includes(p.id) || p.id === result.substitution_player_id)

  const setField = (key, v) => onChange(withGesamt({ ...result, [key]: parse(v) }, key))
  const setSubField = (key, v) => onChange({ ...result, substitution_result: withGesamt({ ...(result.substitution_result || {}), [key]: parse(v) }, key) })
  const toggleSub = (on) => {
    setSub(on)
    if (!on) onChange({ ...result, substitution_player_id: null, substitution_player_name: null, substitution_from: null, substitution_to: null, substitution_result: null })
  }

  return (
    <Card>
      <CardContent className="space-y-4 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold"><div className="rounded-full bg-emerald-100 p-1.5"><User className="h-4 w-4 text-emerald-700" /></div>{player.name}</div>
          <label className="flex items-center gap-2 text-sm text-slate-600"><Checkbox checked={sub} onChange={toggleSub} /><ArrowRightLeft className="h-4 w-4" />Einwechslung</label>
        </div>

        {sub && (
          <div className="space-y-3 rounded-xl bg-amber-50 p-3">
            <div>
              <Label>Eingewechselter Spieler</Label>
              <Select value={result.substitution_player_id || ''} placeholder="Spieler wählen"
                options={candidates.map((p) => ({ value: p.id, label: p.name }))}
                onChange={(id) => {
                  const p = allPlayers.find((x) => x.id === id)
                  onChange({ ...result, substitution_player_id: id, substitution_player_name: p?.name || '', substitution_result: result.substitution_result || { ...EMPTY_SUB } })
                }} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>{player.name} bis Wurf</Label>
                <Input type="number" min="1" max="120" placeholder="z.B. 60" value={result.substitution_from || ''} onChange={(e) => onChange({ ...result, substitution_from: parse(e.target.value) })} />
              </div>
              <div>
                <Label>{result.substitution_player_name || 'Eingewechselter'} ab Wurf</Label>
                <Input type="number" min="1" max="120" placeholder="z.B. 61" value={result.substitution_to || ''} onChange={(e) => onChange({ ...result, substitution_to: parse(e.target.value) })} />
              </div>
            </div>
            {result.substitution_from && result.substitution_to ? (
              <div className="flex gap-2">
                <Badge>{player.name}: {result.substitution_from} Würfe</Badge>
                <Badge>{result.substitution_player_name}: {120 - result.substitution_to + 1} Würfe</Badge>
              </div>
            ) : null}
          </div>
        )}

        <div>
          {sub && <p className="mb-1 text-xs text-slate-500">{player.name}{result.substitution_from ? ` (bis Wurf ${result.substitution_from})` : ''}</p>}
          <Fields fields={fields} values={result} onField={setField} />
        </div>
        {sub && result.substitution_player_id && (
          <div>
            <p className="mb-1 flex items-center gap-1 text-xs text-slate-500"><UserPlus className="h-3 w-3" />{result.substitution_player_name}{result.substitution_to ? ` (ab Wurf ${result.substitution_to})` : ''}</p>
            <Fields fields={fields} values={result.substitution_result} onField={setSubField} />
          </div>
        )}
      </CardContent>
    </Card>
  )
}
