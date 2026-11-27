import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

export default function NotFound() {
  const { t } = useTranslation()
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <p className="text-6xl font-extrabold text-indigo-400">404</p>
      <h1 className="mt-3 text-xl font-bold text-white">{t('common.notFound')}</h1>
      <Link to="/" className="btn-primary mt-6">
        <ArrowLeft className="h-4 w-4" />
        {t('common.back')}
      </Link>
    </div>
  )
}
