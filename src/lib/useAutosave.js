import { useCallback, useEffect, useRef, useState } from 'react'

// Speichert verzögert (debounce) und reiht Änderungen während des Speicherns ein
export function useAutosave(save, { delay = 1500, enabled = true } = {}) {
  const [status, setStatus] = useState('idle')
  const saveRef = useRef(save); saveRef.current = save
  const enabledRef = useRef(enabled); enabledRef.current = enabled
  const timer = useRef(null)
  const running = useRef(false)
  const pending = useRef(false)

  const run = useCallback(async () => {
    running.current = true
    setStatus('saving')
    try {
      await saveRef.current()
      setStatus('saved')
      setTimeout(() => setStatus((s) => (s === 'saved' ? 'idle' : s)), 2500)
    } catch (e) {
      console.error('Autosave fehlgeschlagen:', e)
      setStatus('error')
    }
    running.current = false
    if (pending.current) { pending.current = false; run() }
  }, [])

  const schedule = useCallback(() => {
    if (!enabledRef.current) return
    if (running.current) { pending.current = true; return }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => { timer.current = null; run() }, delay)
  }, [run, delay])

  useEffect(() => () => clearTimeout(timer.current), [])
  return { schedule, status }
}
