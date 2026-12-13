// Foto vom Spielbericht/Wurfzettel auslesen (Ersatz für Base44 InvokeLLM)
import { useState } from 'react'
import { Camera, CheckCircle2, Loader2, Upload, XCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { Button, Card, CardContent, CardHeader, CardTitle } from './ui'

// Bild verkleinern, damit der Upload schnell geht (max. 2000 px, JPEG)
async function toBase64Jpeg(file, maxSide = 2000) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  const url = canvas.toDataURL('image/jpeg', 0.85)
  return url.split(',')[1]
}

export default function ScanReport({ onDataExtracted }) {
  const [busy, setBusy] = useState(false)
  const [state, setState] = useState(null)
  const [error, setError] = useState(null)

  const onFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true); setState(null); setError(null)
    try {
      const image = await toBase64Jpeg(file)
      const { data, error: fnError } = await supabase.functions.invoke('scan-report', { body: { image, media_type: 'image/jpeg' } })
      if (fnError) throw new Error(data?.error || fnError.message)
      if (data?.players?.length) {
        setState('success')
        onDataExtracted(data.players, data.opponent_name, data.opponent_total, data.game_date, data.is_home_game)
      } else {
        setError('Keine Spielerdaten gefunden. Bitte prüfe das Foto.')
        setState('error')
      }
    } catch (err) {
      setError(err.message || 'Fehler beim Hochladen')
      setState('error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="border-dashed border-2 border-emerald-200 bg-emerald-50/30">
      <CardHeader><CardTitle><Camera className="h-5 w-5 text-emerald-600" />Spielbericht oder Wurfzettel fotografieren</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <ul className="list-disc pl-5 text-sm text-slate-600">
          <li>Funktioniert mit offiziellem Spielbericht oder Wurfzettel</li>
          <li>Bei gutem Licht fotografieren, alle Zahlen und Namen gut lesbar</li>
          <li>Das Dokument vollständig im Bild, ohne Schatten und Reflexionen</li>
        </ul>
        <input id="report-upload" type="file" accept="image/*" className="hidden" onChange={onFile} disabled={busy} />
        <Button variant="outline" className="w-full justify-center" disabled={busy} onClick={() => document.getElementById('report-upload').click()}>
          {busy ? <><Loader2 className="h-4 w-4 animate-spin" />Verarbeite Bild...</> : <><Upload className="h-4 w-4" />Foto aufnehmen oder hochladen</>}
        </Button>
        {state === 'success' && <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 className="h-4 w-4" />Daten erfolgreich ausgelesen und eingetragen. Bitte kurz prüfen.</p>}
        {state === 'error' && <p className="flex items-center gap-2 text-sm text-red-600"><XCircle className="h-4 w-4" />{error || 'Fehler beim Verarbeiten des Bildes.'}</p>}
      </CardContent>
    </Card>
  )
}
