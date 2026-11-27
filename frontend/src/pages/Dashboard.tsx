import clsx from 'clsx'
import {
  Activity,
  Briefcase,
  Kanban,
  Loader2,
  RefreshCw,
  Target,
  TrendingUp,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../lib/api'
import { errorMessage, formatDate, scoreColor, skillLabel } from '../lib/format'
import { STATUSES, type Stats, type Status } from '../lib/types'

const FUNNEL_COLORS = ['#6366f1', '#8b5cf6', '#a855f7', '#34d399']

const STATUS_DOT: Record<Status, string> = {
  saved: 'bg-slate-400',
  applied: 'bg-indigo-400',
  hr_interview: 'bg-sky-400',
  technical: 'bg-purple-400',
  offer: 'bg-emerald-400',
  rejected: 'bg-rose-400',
}

export default function Dashboard() {
  const { t, i18n } = useTranslation()
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const lang = i18n.resolvedLanguage ?? 'es'

  useEffect(() => {
    let active = true
    api
      .stats()
      .then((data) => {
        if (active) setStats(data)
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, t))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey, t])

  const retry = () => {
    setLoading(true)
    setError(null)
    setReloadKey((k) => k + 1)
  }

  if (loading) {
    return (
      <div className="flex min-h-[45vh] items-center justify-center gap-2 text-sm text-slate-400">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
        {t('common.loading')}
      </div>
    )
  }

  if (error) {
    return (
      <div className="card flex flex-col items-center gap-4 p-8 text-center">
        <p className="text-sm text-rose-300">{error}</p>
        <button type="button" onClick={retry} className="btn-secondary">
          <RefreshCw className="h-4 w-4" />
          {t('common.retry')}
        </button>
      </div>
    )
  }

  if (!stats || stats.total === 0) {
    return (
      <div className="card flex flex-col items-center gap-4 px-6 py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400">
          <Kanban className="h-7 w-7" />
        </div>
        <h2 className="text-xl font-bold text-white">{t('dashboard.emptyTitle')}</h2>
        <p className="max-w-md text-sm text-slate-400">{t('dashboard.emptyText')}</p>
        <Link to="/board" className="btn-primary mt-2">
          <Kanban className="h-4 w-4" />
          {t('dashboard.goToBoard')}
        </Link>
      </div>
    )
  }

  const funnelData = stats.funnel.map((item) => ({
    name: t(`status.${item.stage}`),
    count: item.count,
  }))

  const weeklyData = stats.weekly.map((item) => ({
    week: formatDate(item.week_start, lang),
    count: item.count,
  }))

  const maxSkillCount = stats.top_skills[0]?.count ?? 1

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">{t('dashboard.title')}</h1>
          <p className="text-sm text-slate-400">{t('dashboard.subtitle')}</p>
        </div>
        <Link to="/board" className="btn-primary self-start sm:self-auto">
          <Kanban className="h-4 w-4" />
          {t('dashboard.goToBoard')}
        </Link>
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
            <span>{t('dashboard.total')}</span>
            <Briefcase className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-white">{stats.total}</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
            <span>{t('dashboard.active')}</span>
            <Activity className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-white">{stats.active}</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
            <span>{t('dashboard.responseRate')}</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-emerald-300">
            {stats.response_rate != null ? `${Math.round(stats.response_rate * 100)}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">{t('dashboard.responseRateHint')}</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
            <span>{t('dashboard.avgScore')}</span>
            <Target className="h-4 w-4 text-purple-400" />
          </div>
          <p
            className={clsx(
              'mt-3 text-3xl font-extrabold',
              scoreColor(stats.avg_match_score).text,
            )}
          >
            {stats.avg_match_score != null ? `${stats.avg_match_score}%` : '—'}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Funnel */}
        <div className="card p-6">
          <h2 className="mb-4 text-base font-bold text-white">{t('dashboard.funnel')}</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelData} layout="vertical" margin={{ left: 8, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
                <XAxis type="number" allowDecimals={false} stroke="#94a3b8" fontSize={12} />
                <YAxis type="category" dataKey="name" width={115} stroke="#cbd5e1" fontSize={12} />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: '0.75rem',
                    color: '#f8fafc',
                  }}
                />
                <Bar dataKey="count" name={t('dashboard.applications')} radius={[0, 8, 8, 0]} barSize={26}>
                  {funnelData.map((entry, idx) => (
                    <Cell key={entry.name} fill={FUNNEL_COLORS[idx % FUNNEL_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Weekly */}
        <div className="card p-6">
          <h2 className="mb-4 text-base font-bold text-white">{t('dashboard.weekly')}</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData} margin={{ left: -12, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="week" stroke="#94a3b8" fontSize={12} />
                <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: '0.75rem',
                    color: '#f8fafc',
                  }}
                />
                <Bar dataKey="count" name={t('dashboard.applications')} fill="#818cf8" radius={[8, 8, 0, 0]} barSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom row: Top skills + Status distribution */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-6 lg:col-span-2">
          <h2 className="mb-4 text-base font-bold text-white">{t('dashboard.topSkills')}</h2>
          {stats.top_skills.length === 0 ? (
            <p className="text-sm text-slate-500">{t('result.none')}</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {stats.top_skills.map((item) => {
                const width = Math.max(8, Math.round((item.count / maxSkillCount) * 100))
                return (
                  <div key={item.skill} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200">
                        {skillLabel(item.skill, t)}
                      </span>
                      <span className="text-slate-400">
                        {item.count} {t('dashboard.applications')}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-400"
                        style={{ width: `${width}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="card p-6">
          <h2 className="mb-4 text-base font-bold text-white">{t('dashboard.byStatus')}</h2>
          <ul className="space-y-3">
            {STATUSES.map((status) => {
              const count = stats.by_status[status] ?? 0
              const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0
              return (
                <li key={status} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-slate-300">
                    <span className={clsx('h-2.5 w-2.5 rounded-full', STATUS_DOT[status])} />
                    {t(`status.${status}`)}
                  </span>
                  <span className="font-semibold text-white">
                    {count}{' '}
                    <span className="text-xs font-normal text-slate-500">({pct}%)</span>
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </div>
  )
}
