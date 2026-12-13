// Anzeige von Mannschafts- und Spielergebnis (Neues Spiel, Bearbeiten, Detailseite)
import { Award, Target, TrendingDown, TrendingUp, AlertTriangle, Minus, Users, Swords, Trophy } from 'lucide-react'
import { sumResults } from '../lib/gameCalc'
import { Badge, Card, CardContent, CardHeader, CardTitle, cn } from './ui'

const COLORS = {
  emerald: 'text-emerald-600 bg-emerald-50', blue: 'text-blue-600 bg-blue-50', purple: 'text-purple-600 bg-purple-50',
  red: 'text-red-600 bg-red-50', amber: 'text-amber-600 bg-amber-50', cyan: 'text-cyan-600 bg-cyan-50',
  indigo: 'text-indigo-600 bg-indigo-50', orange: 'text-orange-600 bg-orange-50',
}

export function TeamResultCard({ playerResults, hidePoints }) {
  const s = sumResults(playerResults || [])
  const items = [
    ...(hidePoints ? [] : [
      { label: 'Satzpunkte', value: s.satzpunkte, icon: Target, color: 'cyan' },
      { label: 'Mannschaftspunkte', value: s.mannschaftspunkte, icon: Target, color: 'indigo' },
    ]),
    { label: 'Gesamt Volle', value: s.volle, icon: TrendingUp, color: 'emerald' },
    { label: 'Gesamt Abräumen', value: s.abraeumen, icon: TrendingUp, color: 'blue' },
    { label: 'Gesamtergebnis', value: s.gesamt, icon: Award, color: 'purple' },
    { label: 'Fehlwürfe', value: s.fehlwurf, icon: AlertTriangle, color: 'red' },
    { label: '9er', value: s.neuner, icon: Target, color: 'amber' },
    { label: 'Bahnen <140', value: s.bahnen_unter_140, icon: AlertTriangle, color: 'orange' },
  ]
  return (
    <Card>
      <CardHeader><CardTitle><Award className="h-5 w-5 text-purple-500" /> Mannschaftsergebnis</CardTitle></CardHeader>
      <CardContent className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {items.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className={cn('rounded-xl p-3', COLORS[color])}>
            <div className="flex items-center gap-1.5 text-xs font-medium"><Icon className="h-4 w-4" />{label}</div>
            <p className="mt-1 text-2xl font-bold">{value}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

const RESULT = {
  win: { label: 'Sieg', className: 'bg-emerald-500 text-white', icon: TrendingUp },
  draw: { label: 'Unentschieden', className: 'bg-amber-500 text-white', icon: Minus },
  loss: { label: 'Niederlage', className: 'bg-red-500 text-white', icon: TrendingDown },
}

export function MatchResultCard({ totalGesamt = 0, opponentTotal = 0, totalSatzpunkte = 0, totalMannschaftspunkte = 0, opponentSatzpunkte = 0, opponentMannschaftspunkte = 0, result }) {
  const r = result ? RESULT[result] : null
  const diff = (totalGesamt || 0) - (opponentTotal || 0)
  const Side = ({ title, icon: Icon, holz, sp, mp, tone }) => (
    <div className={cn('rounded-xl p-4', tone)}>
      <div className="mb-2 flex items-center gap-2 text-sm opacity-80"><Icon className="h-4 w-4" />{title}</div>
      <p className="text-xs opacity-60">Holz</p>
      <p className="text-2xl font-bold">{holz || 0}</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <div><p className="text-xs opacity-60">SP</p><p className="text-lg font-semibold">{sp || 0}</p></div>
        <div><p className="text-xs opacity-60">MP</p><p className="text-lg font-semibold">{mp || 0}</p></div>
      </div>
    </div>
  )
  return (
    <Card className="bg-gradient-to-br from-slate-800 to-slate-900 text-white border-0">
      <CardHeader>
        <CardTitle className="text-white justify-between">
          <span className="flex items-center gap-2"><Trophy className="h-5 w-5 text-amber-400" /> Spielergebnis</span>
          {r && <Badge className={r.className}><r.icon className="h-3 w-3" />{r.label}</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-3">
          <Side title="Wir" icon={Users} holz={totalGesamt} sp={totalSatzpunkte} mp={totalMannschaftspunkte} tone="bg-emerald-500/20 text-emerald-50" />
          <div className="text-center">
            <p className="text-white/60 text-xs">Endergebnis MP</p>
            <p className="text-4xl font-bold">{totalMannschaftspunkte || 0} : {opponentMannschaftspunkte || 0}</p>
            <p className="mt-2 text-white/60 text-xs">Satzpunkte</p>
            <p className="text-lg">{totalSatzpunkte || 0} : {opponentSatzpunkte || 0}</p>
          </div>
          <Side title="Gegner" icon={Swords} holz={opponentTotal} sp={opponentSatzpunkte} mp={opponentMannschaftspunkte} tone="bg-red-500/20 text-red-50" />
        </div>
        <div className="mt-4 rounded-xl bg-white/5 p-3 text-center">
          <p className="text-white/60 text-xs">Holz-Differenz</p>
          <p className={cn('text-xl font-bold', diff >= 0 ? 'text-emerald-400' : 'text-red-400')}>{diff >= 0 ? '+' : ''}{diff}</p>
        </div>
      </CardContent>
    </Card>
  )
}
