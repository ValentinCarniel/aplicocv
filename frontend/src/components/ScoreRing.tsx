import clsx from 'clsx'
import { useTranslation } from 'react-i18next'
import { scoreColor } from '../lib/format'

interface ScoreRingProps {
  score: number | null
  size?: number
  strokeWidth?: number
  label?: string
}

export default function ScoreRing({ score, size = 136, strokeWidth = 10, label }: ScoreRingProps) {
  const { t } = useTranslation()
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = score == null ? 0 : Math.max(0, Math.min(100, score))
  const offset = circumference - (clamped / 100) * circumference
  const colors = scoreColor(score)

  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-white/10"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={colors.ring}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.7s ease-out' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {score == null ? (
          <span className="text-sm font-semibold text-slate-400">{t('result.noScore')}</span>
        ) : (
          <>
            <span className={clsx('text-3xl font-extrabold tracking-tight', colors.text)}>{score}%</span>
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              {label ?? t('result.compatibility')}
            </span>
          </>
        )}
      </div>
    </div>
  )
}
