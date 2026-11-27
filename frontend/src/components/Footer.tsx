import { ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export default function Footer() {
  const { t } = useTranslation()
  const authorName = import.meta.env.VITE_AUTHOR_NAME
  const linkedin = import.meta.env.VITE_AUTHOR_LINKEDIN

  return (
    <footer className="border-t border-white/10 bg-slate-950/80">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-7 text-sm text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p className="text-slate-300">
          {authorName ? (
            <>
              {t('footer.madeBy')}{' '}
              {linkedin ? (
                <a
                  href={linkedin}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-indigo-400 transition hover:text-indigo-300"
                >
                  {authorName}
                </a>
              ) : (
                <span className="font-semibold text-white">{authorName}</span>
              )}
            </>
          ) : (
            <span className="font-semibold text-white">AplicoCV</span>
          )}
        </p>

        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          {t('footer.privacy')}
        </p>
      </div>
    </footer>
  )
}
