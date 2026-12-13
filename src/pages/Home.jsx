import { Link } from 'react-router-dom'
import { BarChart3, ChevronRight, Trophy, Users, Wallet } from 'lucide-react'

const TILES = [
  { to: '/Players', label: 'Spieler', icon: Users, color: 'from-emerald-400 to-emerald-600', desc: 'Mitglieder verwalten' },
  { to: '/Games', label: 'Spiele', icon: Trophy, color: 'from-blue-400 to-blue-600', desc: 'Spielberichte & Ergebnisse' },
  { to: '/Statistics', label: 'Statistiken', icon: BarChart3, color: 'from-purple-400 to-purple-600', desc: 'Auswertungen & Charts' },
  { to: '/Treasury', label: 'Kasse', icon: Wallet, color: 'from-amber-400 to-amber-600', desc: 'Finanzen & Strafen' },
]

export default function Home() {
  return (
    <div className="relative -m-4 min-h-screen overflow-hidden md:-m-8">
      <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: 'url(/logo.jpg)' }} />
      <div className="absolute inset-0 bg-slate-900/80" />
      <div className="relative flex min-h-screen flex-col items-center justify-center p-6">
        <div className="mb-10 text-center text-white">
          <h1 className="text-4xl font-bold md:text-5xl">SK FWT Neunkirchen</h1>
          <p className="mt-2 text-white/70">Vereinsmanager</p>
        </div>
        <div className="grid w-full max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
          {TILES.map((t) => (
            <Link key={t.to} to={t.to} className="group flex items-center gap-4 rounded-2xl bg-white/10 p-5 text-white backdrop-blur transition hover:bg-white/20">
              <div className={`rounded-xl bg-gradient-to-br p-3 shadow-lg ${t.color}`}><t.icon className="h-6 w-6" /></div>
              <div className="flex-1"><p className="font-semibold">{t.label}</p><p className="text-sm text-white/60">{t.desc}</p></div>
              <ChevronRight className="h-5 w-5 text-white/40 group-hover:text-white" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
