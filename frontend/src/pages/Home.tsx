import clsx from 'clsx'
import {
  ArrowDown,
  BarChart3,
  BookmarkPlus,
  CheckCircle2,
  FileText,
  FileUp,
  Kanban,
  Loader2,
  Sparkles,
  Upload,
  Wand2,
  X,
} from 'lucide-react'
import { useRef, useState, type DragEvent, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import AnalysisView from '../components/AnalysisView'
import { api } from '../lib/api'
import { errorMessage } from '../lib/format'
import { samples } from '../lib/samples'
import type { AnalysisResult } from '../lib/types'

const MAX_PDF_BYTES = 5 * 1024 * 1024

export default function Home() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()

  const [resumeTab, setResumeTab] = useState<'pdf' | 'text'>('pdf')
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [resumeText, setResumeText] = useState('')
  const [jobText, setJobText] = useState('')
  const [draggingFile, setDraggingFile] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [result, setResult] = useState<AnalysisResult | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const resultRef = useRef<HTMLDivElement>(null)

  const lang: 'es' | 'en' = (i18n.resolvedLanguage ?? 'es').startsWith('en') ? 'en' : 'es'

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

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDraggingFile(false)
    pickFile(e.dataTransfer.files?.[0])
  }

  const handleLoadSample = () => {
    setResumeTab('text')
    setPdfFile(null)
    setResumeText(samples[lang].resume)
    setJobText(samples[lang].job)
    setResult(null)
  }

  const handleAnalyze = async (e: FormEvent) => {
    e.preventDefault()
    const hasResume = resumeTab === 'pdf' ? Boolean(pdfFile) : resumeText.trim().length >= 50
    if (!hasResume) {
      toast.error(t('analyzer.needResume'))
      return
    }
    if (jobText.trim().length < 30) {
      toast.error(t('analyzer.needJob'))
      return
    }

    const form = new FormData()
    form.append('job_description', jobText)
    if (resumeTab === 'pdf' && pdfFile) {
      form.append('file', pdfFile)
    } else {
      form.append('resume_text', resumeText)
    }

    setAnalyzing(true)
    try {
      const data = await api.analyze(form)
      setResult(data)
      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 80)
    } catch (err) {
      toast.error(errorMessage(err, t))
    } finally {
      setAnalyzing(false)
    }
  }

  return (
    <div className="relative overflow-hidden">
      {/* Decorative background */}
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px] bg-grid" />
      <div
        className="pointer-events-none absolute left-1/2 top-[-120px] -z-10 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-indigo-500/20 blur-[120px]"
        aria-hidden="true"
      />

      {/* HERO */}
      <section className="mx-auto max-w-5xl px-4 pb-12 pt-16 text-center sm:px-6 sm:pt-24 lg:px-8">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-4 py-1.5 text-xs font-semibold text-indigo-300">
          <Sparkles className="h-3.5 w-3.5" />
          {t('hero.badge')}
        </div>

        <h1 className="mx-auto max-w-3xl text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
          {t('hero.title1')}{' '}
          <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-emerald-300 bg-clip-text text-transparent">
            {t('hero.title2')}
          </span>
        </h1>

        <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
          {t('hero.subtitle')}
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <a href="#analyzer" className="btn-primary px-6 py-3 text-base">
            {t('hero.ctaAnalyze')}
            <ArrowDown className="h-4 w-4" />
          </a>
          <Link to="/board" className="btn-secondary px-6 py-3 text-base">
            <Kanban className="h-4 w-4 text-indigo-400" />
            {t('hero.ctaBoard')}
          </Link>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            {t('hero.stat1')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            {t('hero.stat2')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            {t('hero.stat3')}
          </span>
        </div>
      </section>

      {/* ANALYZER */}
      <section id="analyzer" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-8 sm:px-6 lg:px-8">
        <div className="card p-6 sm:p-8">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-white sm:text-2xl">{t('analyzer.title')}</h2>
              <p className="mt-1 text-sm text-slate-400">{t('analyzer.subtitle')}</p>
            </div>
            <button
              type="button"
              onClick={handleLoadSample}
              className="btn-secondary shrink-0 self-start sm:self-auto"
            >
              <Wand2 className="h-4 w-4 text-indigo-400" />
              {t('analyzer.useSample')}
            </button>
          </div>

          <form onSubmit={handleAnalyze} className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Left: Resume */}
              <div className="flex flex-col">
                <div className="mb-2 flex items-center justify-between">
                  <span className="label mb-0">{t('analyzer.resume')}</span>
                  <div className="inline-flex rounded-lg border border-white/10 bg-slate-950/70 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setResumeTab('pdf')}
                      className={clsx(
                        'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition',
                        resumeTab === 'pdf'
                          ? 'bg-indigo-500 text-white'
                          : 'text-slate-400 hover:text-white',
                      )}
                    >
                      <FileUp className="h-3.5 w-3.5" />
                      {t('analyzer.tabPdf')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setResumeTab('text')}
                      className={clsx(
                        'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition',
                        resumeTab === 'text'
                          ? 'bg-indigo-500 text-white'
                          : 'text-slate-400 hover:text-white',
                      )}
                    >
                      <FileText className="h-3.5 w-3.5" />
                      {t('analyzer.tabText')}
                    </button>
                  </div>
                </div>

                {resumeTab === 'pdf' ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault()
                      setDraggingFile(true)
                    }}
                    onDragLeave={() => setDraggingFile(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={clsx(
                      'flex min-h-[240px] flex-1 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition',
                      draggingFile
                        ? 'border-indigo-400 bg-indigo-500/10'
                        : 'border-white/15 bg-slate-950/40 hover:border-indigo-400/60 hover:bg-slate-950/60',
                    )}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/pdf,.pdf"
                      className="hidden"
                      onChange={(e) => pickFile(e.target.files?.[0])}
                    />
                    {pdfFile ? (
                      <div className="space-y-3">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                          <FileText className="h-6 w-6" />
                        </div>
                        <div>
                          <p className="font-semibold text-white">{pdfFile.name}</p>
                          <p className="text-xs text-slate-400">
                            {(pdfFile.size / 1024).toFixed(0)} KB
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setPdfFile(null)
                            if (fileInputRef.current) fileInputRef.current.value = ''
                          }}
                          className="btn-ghost text-xs text-rose-300 hover:text-rose-200"
                        >
                          <X className="h-3.5 w-3.5" />
                          {t('analyzer.remove')}
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
                          <Upload className="h-6 w-6" />
                        </div>
                        <p className="text-sm font-semibold text-slate-200">
                          {t('analyzer.dropTitle')}
                        </p>
                        <p className="text-xs text-slate-500">{t('analyzer.dropHint')}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <textarea
                    rows={10}
                    className="input min-h-[240px] flex-1 resize-y"
                    value={resumeText}
                    onChange={(e) => setResumeText(e.target.value)}
                    placeholder={t('analyzer.resumePlaceholder')}
                  />
                )}
              </div>

              {/* Right: Job description */}
              <div className="flex flex-col">
                <label className="label">{t('analyzer.job')}</label>
                <textarea
                  rows={10}
                  className="input min-h-[240px] flex-1 resize-y"
                  value={jobText}
                  onChange={(e) => setJobText(e.target.value)}
                  placeholder={t('analyzer.jobPlaceholder')}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={analyzing}
                className="btn-primary w-full px-8 py-3 text-base sm:w-auto"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t('analyzer.analyzing')}
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    {t('analyzer.submit')}
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Result */}
        {result && (
          <div ref={resultRef} className="mt-8 scroll-mt-20 space-y-5">
            <AnalysisView result={result} />

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => navigate('/board', { state: { newJobDescription: jobText } })}
                className="btn-primary"
              >
                <BookmarkPlus className="h-4 w-4" />
                {t('analyzer.saveToBoard')}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* FEATURES */}
      <section className="mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 lg:px-8">
        <div className="mb-10 text-center">
          <h2 className="text-2xl font-bold text-white sm:text-3xl">{t('features.title')}</h2>
          <p className="mt-2 text-sm text-slate-400 sm:text-base">{t('features.subtitle')}</p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {[
            { icon: Sparkles, title: t('features.f1Title'), text: t('features.f1Text'), to: '#analyzer', hash: true },
            { icon: Kanban, title: t('features.f2Title'), text: t('features.f2Text'), to: '/board', hash: false },
            { icon: BarChart3, title: t('features.f3Title'), text: t('features.f3Text'), to: '/dashboard', hash: false },
          ].map(({ icon: Icon, title, text, to, hash }) => {
            const inner = (
              <>
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-white">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{text}</p>
              </>
            )
            return hash ? (
              <a
                key={title}
                href={to}
                className="card block p-6 transition hover:border-indigo-400/30 hover:bg-slate-900/80"
              >
                {inner}
              </a>
            ) : (
              <Link
                key={title}
                to={to}
                className="card block p-6 transition hover:border-indigo-400/30 hover:bg-slate-900/80"
              >
                {inner}
              </Link>
            )
          })}
        </div>
      </section>
    </div>
  )
}
