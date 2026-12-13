import { format } from 'date-fns'
import { de } from 'date-fns/locale'

export const fmtDate = (d, pattern = 'dd.MM.yyyy') => (d ? format(new Date(d), pattern, { locale: de }) : '-')
export const fmtLong = (d) => fmtDate(d, 'dd. MMMM yyyy')
export const eur = (n) => `${(Number(n) || 0).toFixed(2)} €`
