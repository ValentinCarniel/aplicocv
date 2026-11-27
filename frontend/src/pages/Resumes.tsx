import clsx from 'clsx'
import { Calendar, FileText, FileUp, Loader2, Trash2, Upload, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { api } from '../lib/api'
import { errorMessage, formatDate, skillLabel } from '../lib/format'
import type { Resume } from '../lib/types'

const MAX_PDF_BYTES = 5 * 1024 * 1024

export default function Resumes() {
  const { t, i18n } = useTranslation()
  const lang = i18n.resolvedLanguage ?? 'es'

  const [resumes, setResumes] = useState<Resume[]>([])
  const [loading, setLoading] = useState(true)

  const [tab, setTab] = useState<'pdf' | 'text'>('pdf')
  const [title, setTitle] = useState('')
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [text, setText] = useState('')
  const [uploading, setUploading] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let active = true
    api
      .listResumes()
      .then((list) => {
        if (active) setResumes(list)
      })
      .catch((err) => {
        if (active) toast.error(errorMessage(err, t))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [t])

  const pickFile = (file: File | undefined) => {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      toast.error(t('analyzer.fileNotPdf'))
      return
    }
    if (file.size > MAX_PDF_BYTES) {
      toast.error(t('analyzer.fileTooLarge'))
      return
    }
    setPdfFile(file)
  }

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault()
    if (tab === 'pdf' && !pdfFile) {
      toast.error(t('analyzer.needResume'))
      return
    }
    if (tab === 'text' && text.trim().length < 50) {
      toast.error(t('analyzer.needResume'))
      return
    }

    const form = new FormData()
    if (title.trim()) form.append('title', title.trim())
    if (tab === 'pdf' && pdfFile) form.append('file', pdfFile)
    else form.append('text', text)

    setUploading(true)
    try {
      const created = await api.uploadResume(form)
      setResumes((prev) => [created, ...prev])
      setTitle('')
      setPdfFile(null)
      setText('')
      if (fileRef.current) fileRef.current.value = ''
      toast.success(t('resumes.uploaded'))
    } catch (err) {
      toast.error(errorMessage(err, t))
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm(t('resumes.confirmDelete'))) return
    setDeletingId(id)
    try {
      await api.deleteResume(id)
      setResumes((prev) => prev.filter((r) => r.id !== id))
      toast.success(t('resumes.deleted'))
    } catch (err) {
      toast.error(errorMessage(err, t))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">{t('resumes.title')}</h1>
        <p className="text-sm text-slate-400">{t('resumes.subtitle')}</p>
      </div>

      {/* Upload card */}
      <form onSubmit={handleUpload} className="card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-white">{t('resumes.upload')}</h2>
          <div className="inline-flex rounded-lg border border-white/10 bg-slate-950/70 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setTab('pdf')}
              className={clsx(
                'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition',
                tab === 'pdf' ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:text-white',
              )}
            >
              <FileUp className="h-3.5 w-3.5" />
              {t('analyzer.tabPdf')}
            </button>
            <button
              type="button"
              onClick={() => setTab('text')}
              className={clsx(
                'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition',
                tab === 'text' ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:text-white',
              )}
            >
              <FileText className="h-3.5 w-3.5" />
              {t('analyzer.tabText')}
            </button>
          </div>
        </div>

        <div>
          <label className="label">{t('resumes.titleLabel')}</label>
          <input
            className="input sm:max-w-md"
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('resumes.titlePlaceholder')}
          />
        </div>

        {tab === 'pdf' ? (
          <div
            onClick={() => fileRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-white/15 bg-slate-950/40 p-6 text-center transition hover:border-indigo-400/60"
          >
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
            {pdfFile ? (
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5 text-emerald-400" />
                <span className="text-sm font-semibold text-white">{pdfFile.name}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setPdfFile(null)
                    if (fileRef.current) fileRef.current.value = ''
                  }}
                  className="btn-ghost p-1 text-rose-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="space-y-1">
                <Upload className="mx-auto h-6 w-6 text-indigo-400" />
                <p className="text-sm font-medium text-slate-200">{t('analyzer.dropTitle')}</p>
                <p className="text-xs text-slate-500">{t('analyzer.dropHint')}</p>
              </div>
            )}
          </div>
        ) : (
          <textarea
            rows={6}
            className="input resize-y"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('analyzer.resumePlaceholder')}
          />
        )}

        <div className="flex justify-end">
          <button type="submit" disabled={uploading} className="btn-primary">
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {t('resumes.upload')}
          </button>
        </div>
      </form>

      {/* Saved list */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
          {t('common.loading')}
        </div>
      ) : resumes.length === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-400">{t('resumes.empty')}</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {resumes.map((resume) => (
            <div key={resume.id} className="card flex flex-col justify-between gap-4 p-5">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-white">{resume.title}</h3>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-slate-400">
                        {resume.file_name && <span>{resume.file_name}</span>}
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatDate(resume.created_at, lang)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(resume.id)}
                    disabled={deletingId === resume.id}
                    className="btn-ghost p-2 text-slate-400 hover:text-rose-300"
                    aria-label={t('form.delete')}
                  >
                    {deletingId === resume.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {resume.years_experience != null && (
                  <p className="text-xs text-slate-400">
                    {t('resumes.years')}:{' '}
                    <span className="font-semibold text-slate-200">
                      {t('result.years', { count: Number(resume.years_experience.toFixed(1)) })}
                    </span>
                  </p>
                )}

                {resume.skills.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      {t('resumes.skills')} ({resume.skills.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {resume.skills.slice(0, 14).map((skill) => (
                        <span
                          key={skill}
                          className="chip border border-white/10 bg-white/5 text-slate-300"
                        >
                          {skillLabel(skill, t)}
                        </span>
                      ))}
                      {resume.skills.length > 14 && (
                        <span className="chip bg-white/5 text-slate-500">
                          +{resume.skills.length - 14}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
