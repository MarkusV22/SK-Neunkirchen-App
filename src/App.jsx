import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from './lib/auth'
import Layout from './components/Layout'
import Home from './pages/Home'
import Players from './pages/Players'
import Games from './pages/Games'
import GameDetail from './pages/GameDetail'
import NewGame from './pages/NewGame'
import EditGame from './pages/EditGame'
import GamesOverview from './pages/GamesOverview'
import Opponents from './pages/Opponents'
import Statistics from './pages/Statistics'
import Treasury from './pages/Treasury'
import Login from './pages/Login'
import { useAuth } from './lib/auth'

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, staleTime: 30_000 } } })

// Bearbeiten-Seiten nur für Admins
function AdminOnly({ children }) {
  const { isAdmin, loading } = useAuth()
  if (loading) return null
  return isAdmin ? children : <Navigate to="/Login" replace />
}

// Pfade wie in der alten App, damit Lesezeichen weiter funktionieren
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="*" element={
              <Layout>
                <Routes>
                  <Route path="/" element={<Statistics />} />
                  <Route path="/Home" element={<Home />} />
                  <Route path="/Statistics" element={<Statistics />} />
                  <Route path="/Players" element={<Players />} />
                  <Route path="/Games" element={<Games />} />
                  <Route path="/GameDetail" element={<GameDetail />} />
                  <Route path="/GamesOverview" element={<GamesOverview />} />
                  <Route path="/NewGame" element={<AdminOnly><NewGame /></AdminOnly>} />
                  <Route path="/EditGame" element={<AdminOnly><EditGame /></AdminOnly>} />
                  <Route path="/Opponents" element={<Opponents />} />
                  <Route path="/Treasury" element={<Treasury />} />
                  <Route path="/Login" element={<Login />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Layout>
            } />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
