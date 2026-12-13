import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Home, Users, Trophy, Shield, BarChart3, Wallet, Menu, X, LogIn, LogOut } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { cn } from './ui'

const NAV = [
  { to: '/Home', label: 'Startseite', icon: Home, color: 'from-slate-400 to-slate-600' },
  { to: '/Players', label: 'Spieler', icon: Users, color: 'from-emerald-400 to-emerald-600' },
  { to: '/Games', label: 'Spiele', icon: Trophy, color: 'from-blue-400 to-blue-600', match: ['/Games', '/NewGame', '/EditGame', '/GameDetail', '/GamesOverview'] },
  { to: '/Opponents', label: 'Gegner', icon: Shield, color: 'from-cyan-400 to-cyan-600' },
  { to: '/Statistics', label: 'Statistiken', icon: BarChart3, color: 'from-purple-400 to-purple-600', match: ['/', '/Statistics'] },
  { to: '/Treasury', label: 'Kasse', icon: Wallet, color: 'from-amber-400 to-amber-600' },
]

export default function Layout({ children }) {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const { user, isAdmin, signOut } = useAuth()

  const Sidebar = () => (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-slate-100 p-6">
        <img src="/logo.jpg" alt="SK FWT Neunkirchen Logo" className="h-12 w-12 rounded-xl object-cover" />
        <div>
          <h1 className="font-bold text-slate-800">SK FWT Neunkirchen</h1>
          <p className="text-xs text-slate-500">Manager</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 p-4">
        {NAV.map((n) => {
          const active = (n.match || [n.to]).includes(pathname)
          return (
            <Link key={n.to} to={n.to} onClick={() => setOpen(false)}
              className={cn('flex items-center gap-3 rounded-xl px-4 py-3 transition-all', active ? `bg-gradient-to-r ${n.color} text-white shadow-lg` : 'text-slate-600 hover:bg-slate-50')}>
              <n.icon className="h-5 w-5" />
              <span className="font-medium">{n.label}</span>
            </Link>
          )
        })}
      </nav>
      <div className="border-t border-slate-100 p-4 space-y-2">
        {user ? (
          <>
            <p className="truncate text-xs text-slate-500">{user.email}{isAdmin && ' · Admin'}</p>
            <button onClick={signOut} className="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900"><LogOut className="h-4 w-4" /> Abmelden</button>
          </>
        ) : (
          <Link to="/Login" onClick={() => setOpen(false)} className="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900"><LogIn className="h-4 w-4" /> Anmelden</Link>
        )}
        <p className="text-center text-xs text-slate-400">© SK FWT Neunkirchen Manager</p>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="fixed inset-x-0 top-0 z-40 flex items-center justify-between border-b border-slate-100 bg-white/90 px-4 py-3 backdrop-blur-lg lg:hidden">
        <div className="flex items-center gap-3">
          <img src="/logo.jpg" alt="" className="h-10 w-10 rounded-xl object-cover" />
          <span className="font-bold text-slate-800">SK FWT Neunkirchen</span>
        </div>
        <button onClick={() => setOpen(true)} className="p-2"><Menu className="h-6 w-6" /></button>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="h-full w-72 bg-white" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setOpen(false)} className="absolute left-60 top-4 p-2"><X className="h-5 w-5" /></button>
            <Sidebar />
          </div>
        </div>
      )}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:block lg:w-72 lg:border-r lg:border-slate-100 lg:bg-white"><Sidebar /></aside>
      <div className="lg:pl-72">
        <main className="pt-16 lg:pt-0"><div className="mx-auto max-w-7xl p-4 md:p-8">{children}</div></main>
      </div>
    </div>
  )
}
