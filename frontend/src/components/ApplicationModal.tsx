import clsx from 'clsx'
import { ExternalLink, Loader2, Sparkles, Trash2, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { api } from '../lib/api'
import { errorMessage, skillLabel } from '../lib/format'
import {
  STATUSES,
  type AnalysisResult,
  type Application,
  type ApplicationInput,
  type Resume,
  type Status,
} from '../lib/types'
import AnalysisView from './AnalysisView'

interface ApplicationModalProps {
  application: Application | null
  initialDescription?: string
  resumes: Resume[]
  onClose: () => void
  onSaved: (app: Application, isNew: boolean) => void
  onDeleted?: (id: string) => void
}

export default function ApplicationModal({
  application,
  initialDescription,
  resumes,
  onClose,
  onSaved,
  onDeleted,
}: ApplicationModalProps) {
  const { t } = useTranslation()
  const isEditing = application !== null

  const [tab, setTab] = useState<'details' | 'analysis'>('details')
  const [company, setCompany] = useState(application?.company ?? '')
  const [role, setRole] = useState(application?.role ?? '')
  const [location, setLocation] = useState(application?.location ?? '')
  const [jobUrl, setJobUrl] = useState(application?.job_url ?? '')
  const [salaryMin, setSalaryMin] = useState(application?.salary_min?.toString() ?? '')
  const [salaryMax, setSalaryMax] = useState(application?.salary_max?.toString() ?? '')
  const [currency, setCurrency] = useState(application?.currency ?? 'USD')
  const [appliedAt, setAppliedAt] = useState(application?.applied_at ?? '')
  const [status, setStatus] = useState<Status>(application?.status ?? 'saved')
  const [jobDescription, setJobDescription] = useState(
    application?.job_description ?? initialDescription ?? '',
  )
  const [notes, setNotes] = useState(application?.notes ?? '')

  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Analysis state for existing application
  const [selectedResumeId, setSelectedResumeId] = useState(resumes[0]?.id ?? '')
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null)
  const [loadingAnalysis, setLoadingAnalysis] = useState(isEditing)
  const [runningAnalysis, setRunningAnalysis] = useState(false)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  useEffect(() => {
    if (!application) return
    let active = true
    api
      .latestAnalysis(application.id)
      .then((res) => {
        if (active) setAnalysis(res)
      })
      .catch(() => {
        /* ignorar si falla carga inicial */
      })
      .finally(() => {
        if (active) setLoadingAnalysis(false)
      })
    return () => {
      active = false
    }
  }, [application])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload: ApplicationInput = {
        company: company.trim(),
        role: role.trim(),
        location: location.trim() || null,
        job_url: jobUrl.trim() || null,
        salary_min: salaryMin ? Number(salaryMin) : null,
        salary_max: salaryMax ? Number(salaryMax) : null,
        currency: salaryMin || salaryMax ? (currency.trim().toUpperCase() || null) : null,
        applied_at: appliedAt || null,
        job_description: jobDescription.trim(),
        notes: notes.trim() || null,
        ...(isEditing ? {} : { status }),
      }

      const saved = isEditing
        ? await api.updateApplication(application.id, payload)
        : await api.createApplication(payload)

      toast.success(t('form.saved'))
      onSaved(saved, !isEditing)
    } catch (err) {
      toast.error(errorMessage(err, t))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!application || !window.confirm(t('form.confirmDelete'))) return
    setDeleting(true)
    try {
      await api.deleteApplication(application.id)
      toast.success(t('form.deleted'))
      onDeleted?.(application.id)
    } catch (err) {
      toast.error(errorMessage(err, t))
    } finally {
      setDeleting(false)
    }
  }

  const handleRunAnalysis = async () => {
    if (!application || !selectedResumeId) return
    setRunningAnalysis(true)
    try {
      const res = await api.analyzeApplication(application.id, selectedResumeId)
      setAnalysis(res)
      onSaved({ ...application, match_score: res.score }, false)
    } catch (err) {
      toast.error(errorMessage(err, t))
    } finally {
      setRunningAnalysis(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-white">
              {isEditing ? `${application.role} · ${application.company}` : t('form.createTitle')}
            </h2>
            {isEditing && application.job_url && (
              <a
                href={application.job_url}
                target="_blank"
                rel="noreferrer"
                className="mt-0.5 inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
              >
                {t('form.jobUrl')}
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          <button type="button" onClick={onClose} className="btn-ghost p-2" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs (when editing) */}
        {isEditing && (
          <div className="flex border-b border-white/10 px-6">
            <button
              type="button"
              onClick={() => setTab('details')}
              className={clsx(
                'border-b-2 px-4 py-2.5 text-sm font-semibold transition',
                tab === 'details'
                  ? 'border-indigo-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200',
              )}
            >
              {t('form.editTitle')}
            </button>
            <button
              type="button"
              onClick={() => setTab('analysis')}
              className={clsx(
                'inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition',
                tab === 'analysis'
                  ? 'border-indigo-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200',
              )}
            >
              <Sparkles className="h-4 w-4 text-indigo-400" />
              {t('form.analysisTitle')}
              {application.match_score != null && (
                <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-xs text-indigo-300">
                  {application.match_score}%
                </span>
              )}
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'details' ? (
            <form id="app-form" onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label">{t('form.company')} *</label>
                  <input
                    className="input"
                    required
                    maxLength={120}
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Nimbus Labs"
                  />
                </div>
                <div>
                  <label className="label">{t('form.role')} *</label>
                  <input
                    className="input"
                    required
                    maxLength={120}
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="Full Stack Developer Jr"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label">{t('form.location')}</label>
                  <input
                    className="input"
                    maxLength={120}
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Remoto (LATAM)"
                  />
                </div>
                <div>
                  <label className="label">{t('form.jobUrl')}</label>
                  <input
                    type="url"
                    className="input"
                    value={jobUrl}
                    onChange={(e) => setJobUrl(e.target.value)}
                    placeholder="https://..."
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <div>
                  <label className="label">{t('form.salaryMin')}</label>
                  <input
                    type="number"
                    min={0}
                    className="input"
                    value={salaryMin}
                    onChange={(e) => setSalaryMin(e.target.value)}
                    placeholder="1000"
                  />
                </div>
                <div>
                  <label className="label">{t('form.salaryMax')}</label>
                  <input
                    type="number"
                    min={0}
                    className="input"
                    value={salaryMax}
                    onChange={(e) => setSalaryMax(e.target.value)}
                    placeholder="1500"
                  />
                </div>
                <div>
                  <label className="label">{t('form.currency')}</label>
                  <select className="input" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                    <option value="USD">USD</option>
                    <option value="ARS">ARS</option>
                    <option value="EUR">EUR</option>
                    <option value="MXN">MXN</option>
                    <option value="COP">COP</option>
                    <option value="CLP">CLP</option>
                  </select>
                </div>
                <div>
                  <label className="label">{t('form.appliedAt')}</label>
                  <input
                    type="date"
                    className="input"
                    value={appliedAt}
                    onChange={(e) => setAppliedAt(e.target.value)}
                  />
                </div>
              </div>

              {!isEditing && (
                <div>
                  <label className="label">{t('form.status')}</label>
                  <select
                    className="input"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as Status)}
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {t(`status.${s}`)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="label">{t('form.description')}</label>
                <textarea
                  rows={5}
                  className="input resize-y"
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder={t('analyzer.jobPlaceholder')}
                />
                <p className="mt-1 text-xs text-slate-500">{t('form.descriptionHint')}</p>
              </div>

              {isEditing && application.job_skills.length > 0 && (
                <div>
                  <span className="label">{t('form.detectedSkills')}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {application.job_skills.map((skill) => (
                      <span key={skill} className="chip border border-white/10 bg-white/5 text-slate-300">
                        {skillLabel(skill, t)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="label">{t('form.notes')}</label>
                <textarea
                  rows={3}
                  className="input resize-y"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t('form.notesPlaceholder')}
                />
              </div>
            </form>
          ) : (
            <div className="space-y-5">
              {!application?.job_description.trim() || application.job_description.trim().length < 30 ? (
                <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-4 text-sm text-amber-200">
                  {t('form.noDescription')}
                </div>
              ) : resumes.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-6 text-center">
                  <p className="text-sm text-slate-300">{t('form.noResumes')}</p>
                  <Link to="/resumes" onClick={onClose} className="btn-primary">
                    {t('form.goToResumes')}
                  </Link>
                </div>
              ) : (
                <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-slate-950/60 p-4 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <label className="label">{t('form.selectResume')}</label>
                    <select
                      className="input"
                      value={selectedResumeId}
                      onChange={(e) => setSelectedResumeId(e.target.value)}
                    >
                      {resumes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={handleRunAnalysis}
                    disabled={runningAnalysis || !selectedResumeId}
                    className="btn-primary shrink-0"
                  >
                    {runningAnalysis ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    {t('form.analyze')}
                  </button>
                </div>
              )}

              {loadingAnalysis ? (
                <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-400">
                  <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
                  {t('common.loading')}
                </div>
              ) : (
                analysis && <AnalysisView result={analysis} compact />
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        {tab === 'details' && (
          <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-slate-950/50 px-6 py-4">
            {isEditing ? (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="btn-danger"
              >
                <Trash2 className="h-4 w-4" />
                {t('form.delete')}
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <button type="button" onClick={onClose} className="btn-secondary">
                {t('form.cancel')}
              </button>
              <button type="submit" form="app-form" disabled={saving} className="btn-primary">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {t('form.save')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
