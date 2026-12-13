import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

export default function BackLink({ to }) {
  return <Link to={to} className="rounded-lg p-2 hover:bg-slate-100"><ArrowLeft className="h-5 w-5" /></Link>
}
