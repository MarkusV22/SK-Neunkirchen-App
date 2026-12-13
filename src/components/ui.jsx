// Schlanke UI-Bausteine (Ersatz für die shadcn/ui-Komponenten von Base44)
import { createContext, useContext, useState } from 'react'
import { X } from 'lucide-react'

export const cn = (...c) => c.filter(Boolean).join(' ')

const BTN = {
  default: 'bg-slate-900 text-white hover:bg-slate-800',
  primary: 'bg-emerald-600 text-white hover:bg-emerald-700',
  outline: 'border border-slate-200 bg-white hover:bg-slate-50 text-slate-700',
  ghost: 'hover:bg-slate-100 text-slate-600',
  destructive: 'bg-red-600 text-white hover:bg-red-700',
}
const SIZE = { md: 'h-10 px-4 text-sm', sm: 'h-8 px-3 text-sm', icon: 'h-9 w-9 justify-center' }

export function Button({ variant = 'default', size = 'md', className, ...p }) {
  return (
    <button
      type="button"
      className={cn('inline-flex items-center gap-2 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none', BTN[variant], SIZE[size], className)}
      {...p}
    />
  )
}

export const Card = ({ className, ...p }) => <div className={cn('rounded-2xl bg-white shadow-sm border border-slate-100', className)} {...p} />
export const CardHeader = ({ className, ...p }) => <div className={cn('p-5 pb-2', className)} {...p} />
export const CardTitle = ({ className, ...p }) => <h3 className={cn('text-lg font-semibold text-slate-800 flex items-center gap-2', className)} {...p} />
export const CardContent = ({ className, ...p }) => <div className={cn('p-5 pt-3', className)} {...p} />

const FIELD = 'w-full h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40 disabled:bg-slate-50 read-only:bg-slate-50'
export const Input = ({ className, ...p }) => <input className={cn(FIELD, className)} {...p} />
export const Textarea = ({ className, ...p }) => <textarea className={cn(FIELD, 'h-auto py-2', className)} {...p} />
export const Label = ({ className, ...p }) => <label className={cn('text-sm font-medium text-slate-600 flex items-center gap-1.5', className)} {...p} />

// Native Auswahlliste: options = [{value, label}] oder Strings
export function Select({ value, onChange, options, placeholder, className, ...p }) {
  return (
    <select className={cn(FIELD, 'pr-8', className)} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...p}>
      {placeholder && <option value="" disabled>{placeholder}</option>}
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value
        return <option key={v} value={v}>{typeof o === 'string' ? o : o.label}</option>
      })}
    </select>
  )
}

export const Badge = ({ className, ...p }) => (
  <span className={cn('inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium bg-slate-100 text-slate-700', className)} {...p} />
)

export function Checkbox({ checked, onChange, disabled, id, className }) {
  return (
    <input
      id={id}
      type="checkbox"
      className={cn('h-4 w-4 rounded accent-emerald-600', className)}
      checked={!!checked}
      disabled={disabled}
      onChange={(e) => onChange?.(e.target.checked)}
    />
  )
}

export function Dialog({ open, onClose, title, children, footer, wide }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className={cn('w-full max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-xl', wide ? 'max-w-2xl' : 'max-w-lg')} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <h2 className="text-lg font-semibold">{title}</h2>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-4 w-4" /></Button>
        </div>
        <div className="p-5 space-y-4">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 p-4">{footer}</div>}
      </div>
    </div>
  )
}

// Button mit Bestätigungsdialog (Ersatz für AlertDialog)
export function ConfirmButton({ title, description, confirmLabel = 'Löschen', onConfirm, danger = true, children, ...btn }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button {...btn} onClick={() => setOpen(true)}>{children}</Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        footer={<>
          <Button variant="outline" onClick={() => setOpen(false)}>Abbrechen</Button>
          <Button variant={danger ? 'destructive' : 'primary'} onClick={() => { setOpen(false); onConfirm() }}>{confirmLabel}</Button>
        </>}
      >
        <p className="text-sm text-slate-600">{description}</p>
      </Dialog>
    </>
  )
}

const TabsCtx = createContext(null)
export function Tabs({ value, defaultValue, onChange, children, className }) {
  const [inner, setInner] = useState(defaultValue)
  const v = value ?? inner
  const set = (x) => { setInner(x); onChange?.(x) }
  return <TabsCtx.Provider value={{ v, set }}><div className={className}>{children}</div></TabsCtx.Provider>
}
export const TabsList = ({ className, ...p }) => <div className={cn('inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1', className)} {...p} />
export function Tab({ value, children }) {
  const { v, set } = useContext(TabsCtx)
  return (
    <button type="button" onClick={() => set(value)} className={cn('flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium', v === value ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-800')}>
      {children}
    </button>
  )
}
export function TabPanel({ value, children, className }) {
  const { v } = useContext(TabsCtx)
  return v === value ? <div className={cn('mt-4', className)}>{children}</div> : null
}

export const Table = ({ className, ...p }) => <div className="overflow-x-auto"><table className={cn('w-full text-sm', className)} {...p} /></div>
export const Th = ({ className, ...p }) => <th className={cn('h-10 px-2 text-left font-medium text-slate-500 border-b border-slate-100', className)} {...p} />
export const Td = ({ className, ...p }) => <td className={cn('p-2 border-b border-slate-50', className)} {...p} />

export const Spinner = () => (
  <div className="flex justify-center py-16"><div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-800" /></div>
)

export function PageHeader({ icon: Icon, color = 'from-slate-500 to-slate-700', title, subtitle, children, back }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        {back}
        {Icon && <div className={cn('rounded-xl bg-gradient-to-br p-3 text-white shadow-lg', color)}><Icon className="h-6 w-6" /></div>}
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2 flex-wrap">{title}</h1>
          {subtitle && <p className="text-slate-500 text-sm">{subtitle}</p>}
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

export function Empty({ icon: Icon, title, text }) {
  return (
    <div className="py-16 text-center text-slate-500">
      {Icon && <Icon className="mx-auto mb-3 h-12 w-12 text-slate-300" />}
      <h3 className="font-semibold text-slate-700">{title}</h3>
      {text && <p className="text-sm">{text}</p>}
    </div>
  )
}

export function SaveStatus({ status }) {
  if (!status || status === 'idle') return null
  const map = { saving: ['text-slate-500', 'Speichern…'], saved: ['text-emerald-600', 'Gespeichert'], error: ['text-red-600', 'Fehler beim Speichern'] }
  const [c, t] = map[status]
  return <span className={cn('text-xs', c)}>{t}</span>
}
