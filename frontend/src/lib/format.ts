import type { TFunction } from 'i18next'
import { ApiError } from './api'

/** Traduce nombres de skills cuando tienen una forma natural en español. */
export function skillLabel(skill: string, t: TFunction): string {
  return t(`skillNames.${skill}`, { defaultValue: skill })
}

export function errorMessage(error: unknown, t: TFunction): string {
  if (error instanceof ApiError) {
    return t(`errors.${error.code}`, { defaultValue: t('errors.unknown_error') })
  }
  const code = (error as { code?: string } | null)?.code
  if (code) return t(`authErrors.${code}`, { defaultValue: (error as Error).message })
  if (error instanceof Error && error.message) return error.message
  return t('errors.unknown_error')
}

export function scoreColor(score: number | null | undefined) {
  if (score == null) return { text: 'text-slate-400', bg: 'bg-slate-500/15', ring: '#64748b', bar: 'bg-slate-500' }
  if (score >= 80) return { text: 'text-emerald-300', bg: 'bg-emerald-500/15', ring: '#34d399', bar: 'bg-emerald-400' }
  if (score >= 60) return { text: 'text-indigo-300', bg: 'bg-indigo-500/15', ring: '#818cf8', bar: 'bg-indigo-400' }
  if (score >= 40) return { text: 'text-amber-300', bg: 'bg-amber-500/15', ring: '#fbbf24', bar: 'bg-amber-400' }
  return { text: 'text-rose-300', bg: 'bg-rose-500/15', ring: '#fb7185', bar: 'bg-rose-400' }
}

export function formatDate(value: string | null, lang: string) {
  if (!value) return ''
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value)
  return date.toLocaleDateString(lang, { day: 'numeric', month: 'short' })
}

export function relativeDays(value: string | null, lang: string) {
  if (!value) return ''
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value)
  const days = Math.round((date.getTime() - Date.now()) / 86_400_000)
  return new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }).format(days, 'day')
}

export function formatSalary(min: number | null, max: number | null, currency: string | null, lang: string) {
  if (min == null && max == null) return ''
  const fmt = new Intl.NumberFormat(lang, { maximumFractionDigits: 0 })
  const range = min != null && max != null ? `${fmt.format(min)} - ${fmt.format(max)}` : fmt.format((min ?? max)!)
  return currency ? `${currency} ${range}` : range
}
