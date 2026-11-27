import clsx from 'clsx'
import { Eraser, FileText, Info, Kanban, LayoutDashboard, Loader2, RotateCcw, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, Outlet } from 'react-router-dom'
import { toast } from 'sonner'
import { api } from '../lib/api'
import { errorMessage } from '../lib/format'

const BANNER_KEY = 'aplicocv_sample_banner_dismissed'

export default function AppLayout() {
  const { t } = useTranslation()
  const [version, setVersion] = useState(0)
  const [busy, setBusy] = useState<'reset' | 'clear' | null>(null)
  const [showBanner, setShowBanner] = useState(() => localStorage.getItem(BANNER_KEY) !== '1')

  const dismissBanner = () => {
    setShowBanner(false)
    localStorage.setItem(BANNER_KEY, '1')
  }

  const tabClass = ({ isActive }: { isActive: boolean }) =>
    clsx(
      'inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition',
      isActive
        ? 'border-indigo-400 text-white'
        : 'border-transparent text-slate-400 hover:border-white/15 hover:text-slate-200',
    )

  const handleReset = async () => {
    if (!window.confirm(t('workspace.confirmReset'))) return
    setBusy('reset')
    try {
      await api.resetWorkspace()
      localStorage.removeItem(BANNER_KEY)
      setShowBanner(true)
      setVersion((v) => v + 1)
      toast.success(t('workspace.resetDone'))
    } catch (err) {
      toast.error(errorMessage(err, t))
    } finally {
      setBusy(null)
    }
  }

  const handleClear = async () => {
    if (!window.confirm(t('workspace.confirmClear'))) return
    setBusy('clear')
    try {
      await api.clearWorkspace()
      dismissBanner()
      setVersion((v) => v + 1)
      toast.success(t('workspace.clearDone'))
    } catch (err) {
      toast.error(errorMessage(err, t))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {showBanner && (
        <div className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3 text-sm text-indigo-200">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
            <span>{t('workspace.sampleBanner')}</span>
          </div>
          <button
            type="button"
            onClick={dismissBanner}
            className="shrink-0 rounded-lg p-1 text-indigo-300/80 transition hover:bg-white/10 hover:text-white"
            aria-label="Cerrar aviso"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-white/10">
        <div className="flex items-center gap-1 overflow-x-auto">
          <NavLink to="/dashboard" className={tabClass}>
            <LayoutDashboard className="h-4 w-4" />
            {t('nav.dashboard')}
          </NavLink>
          <NavLink to="/board" className={tabClass}>
            <Kanban className="h-4 w-4" />
            {t('nav.board')}
          </NavLink>
          <NavLink to="/resumes" className={tabClass}>
            <FileText className="h-4 w-4" />
            {t('nav.resumes')}
          </NavLink>
        </div>

        <div className="flex items-center gap-1.5 pb-2 sm:pb-0">
          <button
            type="button"
            onClick={handleReset}
            disabled={busy !== null}
            className="btn-ghost px-2.5 py-1.5 text-xs text-slate-400 hover:text-indigo-300"
          >
            {busy === 'reset' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5" />
            )}
            {t('workspace.resetExamples')}
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={busy !== null}
            className="btn-ghost px-2.5 py-1.5 text-xs text-slate-400 hover:text-rose-300"
          >
            {busy === 'clear' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Eraser className="h-3.5 w-3.5" />
            )}
            {t('workspace.startFresh')}
          </button>
        </div>
      </div>

      <Outlet key={version} />
    </div>
  )
}
