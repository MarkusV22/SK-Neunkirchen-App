import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { LogIn, Mail } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from '../components/ui'

// Anmeldung per E-Mail-Link (kein Passwort nötig)
export default function Login() {
  const { isAuthenticated } = useAuth()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState(null)
  if (isAuthenticated) return <Navigate to="/" replace />

  const send = async (e) => {
    e.preventDefault()
    setError(null)
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } })
    if (error) setError(error.message)
    else setSent(true)
  }

  return (
    <div className="mx-auto mt-16 max-w-md">
      <Card>
        <CardHeader><CardTitle><LogIn className="h-5 w-5" />Anmelden</CardTitle></CardHeader>
        <CardContent>
          {sent ? (
            <p className="flex items-start gap-2 text-sm text-slate-600"><Mail className="h-5 w-5 text-emerald-600" />Wir haben dir einen Anmelde-Link an {email} geschickt. Öffne ihn auf diesem Gerät.</p>
          ) : (
            <form onSubmit={send} className="space-y-4">
              <div><Label>E-Mail-Adresse</Label><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@beispiel.at" /></div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <Button type="submit" variant="primary" className="w-full justify-center">Anmelde-Link schicken</Button>
              <p className="text-xs text-slate-500">Bearbeiten dürfen nur Admins. Alle anderen Mitglieder können sich anmelden, um die Kasse zu sehen.</p>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
