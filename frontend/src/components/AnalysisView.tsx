import clsx from 'clsx'
import {
  AlertCircle,
  AlertTriangle,
  Award,
  Briefcase,
  CheckCircle2,
  Lightbulb,
  Sparkles,
  XCircle,
} from 'lucide-react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { scoreColor, skillLabel } from '../lib/format'
import type { AnalysisResult, Suggestion } from '../lib/types'
import ScoreRing from './ScoreRing'

interface AnalysisViewProps {
  result: AnalysisResult
  compact?: boolean
}

function formatSuggestionParams(suggestion: Suggestion, t: TFunction): Record<string, unknown> {
  const params: Record<string, unknown> = { ...suggestion.params }
  if (Array.isArray(params.skills)) {
    params.skills = (params.skills as string[]).map((s) => skillLabel(s, t)).join(', ')
  }
  if (Array.isArray(params.pairs)) {
    params.pairs = (params.pairs as { cv: string; job: string }[])
      .map((p) => `"${p.cv}" → "${p.job}"`)
      .join(', ')
  }
  if (typeof params.job === 'string') {
    params.job = t(`seniority.${params.job}`, { defaultValue: params.job })
  }
  if (typeof params.cv === 'string') {
    params.cv = t(`seniority.${params.cv}`, { defaultValue: params.cv })
  }
  return params
}

export default function AnalysisView({ result, compact = false }: AnalysisViewProps) {
  const { t } = useTranslation()
  const colors = scoreColor(result.score)

  const requiredMissing = result.missing.filter((m) => m.required)
  const niceMissing = result.missing.filter((m) => !m.required)

  return (
    <div className={clsx('animate-fade-up space-y-6', compact && 'space-y-4')}>
      {/* Summary Header */}
      <div className="card flex flex-col items-center gap-6 p-6 sm:flex-row sm:items-center">
        <ScoreRing score={result.score} size={compact ? 116 : 140} />

        <div className="flex-1 space-y-3 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <h3 className="text-xl font-bold text-white">{t('result.title')}</h3>
            {result.level && (
              <span className={clsx('chip font-semibold', colors.bg, colors.text)}>
                {t(`result.levels.${result.level}`)}
              </span>
            )}
          </div>

          {result.level && (
            <p className="text-sm text-slate-300">{t(`result.levelText.${result.level}`)}</p>
          )}

          {/* Sub-scores */}
          <div className="grid grid-cols-2 gap-3 pt-1 sm:max-w-md">
            <div className="rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5">
              <div className="text-xs text-slate-400">{t('result.skillsScore')}</div>
              <div className={clsx('mt-0.5 text-lg font-bold', scoreColor(result.skills_score).text)}>
                {result.skills_score != null ? `${result.skills_score}%` : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5">
              <div className="text-xs text-slate-400">{t('result.experienceScore')}</div>
              <div className={clsx('mt-0.5 text-lg font-bold', scoreColor(result.experience_score).text)}>
                {result.experience_score != null ? `${result.experience_score}%` : '—'}
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-500">
            {t('result.statsLine', {
              jobSkills: result.stats.job_skills,
              required: result.stats.required_skills,
              cvSkills: result.stats.cv_skills,
              words: result.stats.cv_words,
            })}
          </p>
        </div>
      </div>

      {/* Matched vs Missing */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Matched */}
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              {t('result.matched')}
            </h4>
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-300">
              {result.matched.length}
            </span>
          </div>

          {result.matched.length === 0 ? (
            <p className="text-sm text-slate-500">{t('result.none')}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {result.matched.map((item) => (
                <span
                  key={item.skill}
                  className={clsx(
                    'chip border',
                    item.required
                      ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-200'
                      : 'border-emerald-500/20 bg-emerald-500/5 text-emerald-300/90',
                  )}
                  title={item.required ? t('result.required') : t('result.niceToHave')}
                >
                  <span>{skillLabel(item.skill, t)}</span>
                  {item.required && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                  )}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Missing */}
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-rose-300">
              <XCircle className="h-4 w-4" />
              {t('result.missing')}
            </h4>
            <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-xs font-semibold text-rose-300">
              {result.missing.length}
            </span>
          </div>

          {result.missing.length === 0 ? (
            <p className="text-sm text-emerald-300/80">{t('result.none')}</p>
          ) : (
            <div className="space-y-3">
              {requiredMissing.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-rose-400/90">
                    {t('result.required')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {requiredMissing.map((item) => (
                      <span
                        key={item.skill}
                        className="chip border border-rose-500/30 bg-rose-500/15 text-rose-200"
                      >
                        {skillLabel(item.skill, t)}
                        {item.alternatives.length > 0 && (
                          <span className="text-rose-300/70">
                            {' '}
                            ({t('result.or')}{' '}
                            {item.alternatives.map((a) => skillLabel(a, t)).join(` ${t('result.or')} `)})
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {niceMissing.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-400/90">
                    {t('result.niceToHave')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {niceMissing.map((item) => (
                      <span
                        key={item.skill}
                        className="chip border border-amber-500/25 bg-amber-500/10 text-amber-200"
                      >
                        {skillLabel(item.skill, t)}
                        {item.alternatives.length > 0 && (
                          <span className="text-amber-300/70">
                            {' '}
                            ({t('result.or')}{' '}
                            {item.alternatives.map((a) => skillLabel(a, t)).join(` ${t('result.or')} `)})
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Categories & Experience */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Category coverage */}
        {result.categories.length > 0 && (
          <div className="card p-5 lg:col-span-2">
            <h4 className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
              <Award className="h-4 w-4 text-indigo-400" />
              {t('result.categories')}
            </h4>
            <div className="grid gap-3 sm:grid-cols-2">
              {result.categories.map((cat) => {
                const pct = cat.total > 0 ? Math.round((cat.matched / cat.total) * 100) : 0
                return (
                  <div key={cat.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-300">
                        {t(`categories.${cat.category}`, { defaultValue: cat.category })}
                      </span>
                      <span className="font-semibold text-slate-400">
                        {cat.matched}/{cat.total} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/10">
                      <div
                        className={clsx('h-full rounded-full transition-all duration-500', scoreColor(pct).bar)}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Experience & Seniority */}
        <div className={clsx('card p-5', result.categories.length === 0 && 'lg:col-span-3')}>
          <h4 className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
            <Briefcase className="h-4 w-4 text-indigo-400" />
            {t('result.experience')}
          </h4>
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-400">{t('result.requiredYears')}</dt>
              <dd className="font-semibold text-white">
                {result.experience.required_years != null
                  ? t('result.years', { count: result.experience.required_years })
                  : t('result.notSpecified')}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-400">{t('result.cvYears')}</dt>
              <dd className="font-semibold text-white">
                {result.experience.cv_years != null
                  ? t('result.years', { count: Number(result.experience.cv_years.toFixed(1)) })
                  : t('result.notDetected')}
              </dd>
            </div>
            <div className="border-t border-white/10 pt-3">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-400">{t('result.jobLevel')}</dt>
                <dd className="font-semibold text-indigo-300">
                  {result.experience.job_level
                    ? t(`seniority.${result.experience.job_level}`)
                    : t('result.notSpecified')}
                </dd>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-400">{t('result.cvLevel')}</dt>
              <dd className="font-semibold text-slate-200">
                {result.experience.cv_level
                  ? t(`seniority.${result.experience.cv_level}`)
                  : t('result.notDetected')}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Actionable Suggestions */}
      {result.suggestions.length > 0 && (
        <div className="card p-5">
          <h4 className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
            <Lightbulb className="h-4 w-4 text-amber-400" />
            {t('result.suggestions')}
          </h4>
          <ul className="space-y-2.5">
            {result.suggestions.map((suggestion, idx) => {
              const params = formatSuggestionParams(suggestion, t)
              const isHigh = suggestion.priority === 'high'
              const isMed = suggestion.priority === 'medium'
              const isGreat = suggestion.code === 'great_match'
              const Icon = isGreat
                ? Sparkles
                : isHigh
                  ? AlertCircle
                  : isMed
                    ? AlertTriangle
                    : Lightbulb
              return (
                <li
                  key={`${suggestion.code}-${idx}`}
                  className={clsx(
                    'flex items-start gap-3 rounded-xl border p-3.5 text-sm',
                    isGreat
                      ? 'border-emerald-500/25 bg-emerald-500/10'
                      : isHigh
                        ? 'border-rose-500/25 bg-rose-500/10'
                        : isMed
                          ? 'border-amber-500/25 bg-amber-500/10'
                          : 'border-white/10 bg-white/[0.03]',
                  )}
                >
                  <Icon
                    className={clsx(
                      'mt-0.5 h-4 w-4 shrink-0',
                      isGreat
                        ? 'text-emerald-400'
                        : isHigh
                          ? 'text-rose-400'
                          : isMed
                            ? 'text-amber-400'
                            : 'text-indigo-400',
                    )}
                  />
                  <div className="space-y-0.5">
                    <p className="font-semibold text-white">
                      {t(`suggestions.${suggestion.code}.title`, params)}
                    </p>
                    <p className="text-slate-300">
                      {t(`suggestions.${suggestion.code}.body`, params)}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {/* Extra CV skills */}
      {result.extra.length > 0 && !compact && (
        <div className="card p-5">
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t('result.extra')}
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {result.extra.map((item) => (
              <span
                key={item.skill}
                className="chip border border-white/10 bg-white/5 text-slate-300"
              >
                {skillLabel(item.skill, t)}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
