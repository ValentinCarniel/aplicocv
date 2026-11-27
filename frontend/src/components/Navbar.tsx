import clsx from 'clsx'
import {
  BriefcaseBusiness,
  FileText,
  Globe,
  Kanban,
  LayoutDashboard,
  Menu,
  Sparkles,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink } from 'react-router-dom'

export default function Navbar() {
  const { t, i18n } = useTranslation()
  const [menuOpen, setMenuOpen] = useState(false)

  const currentLang = (i18n.resolvedLanguage ?? 'es').startsWith('en') ? 'en' : 'es'

  const toggleLanguage = () => {
    void i18n.changeLanguage(currentLang === 'es' ? 'en' : 'es')
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    clsx(
      'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition',
      isActive ? 'bg-indigo-500/15 text-indigo-300' : 'text-slate-300 hover:bg-white/5 hover:text-white',
    )

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5 text-white">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 shadow-lg shadow-indigo-500/25">
            <BriefcaseBusiness className="h-5 w-5 text-white" />
          </span>
          <span className="text-lg font-bold tracking-tight">
            Aplico<span className="text-indigo-400">CV</span>
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex">
          <NavLink to="/" end className={navLinkClass}>
            <Sparkles className="h-4 w-4" />
            {t('nav.analyzer')}
          </NavLink>
          <NavLink to="/dashboard" className={navLinkClass}>
            <LayoutDashboard className="h-4 w-4" />
            {t('nav.dashboard')}
          </NavLink>
          <NavLink to="/board" className={navLinkClass}>
            <Kanban className="h-4 w-4" />
            {t('nav.board')}
          </NavLink>
          <NavLink to="/resumes" className={navLinkClass}>
            <FileText className="h-4 w-4" />
            {t('nav.resumes')}
          </NavLink>
        </nav>

        {/* Desktop language switcher */}
        <div className="hidden items-center md:flex">
          <button
            type="button"
            onClick={toggleLanguage}
            className="btn-ghost gap-1.5 border border-white/10 px-2.5 py-1.5 text-xs font-semibold uppercase"
            aria-label="Toggle language"
          >
            <Globe className="h-3.5 w-3.5 text-indigo-400" />
            {currentLang === 'es' ? 'ES → EN' : 'EN → ES'}
          </button>
        </div>

        {/* Mobile menu button */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={toggleLanguage}
            className="btn-ghost border border-white/10 px-2 py-1.5 text-xs font-semibold uppercase"
          >
            {currentLang.toUpperCase()}
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="btn-ghost p-2"
            aria-label="Menu"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="border-t border-white/10 bg-slate-950/95 px-4 py-4 md:hidden">
          <div className="flex flex-col gap-1.5">
            <NavLink to="/" end className={navLinkClass} onClick={() => setMenuOpen(false)}>
              <Sparkles className="h-4 w-4" />
              {t('nav.analyzer')}
            </NavLink>
            <NavLink to="/dashboard" className={navLinkClass} onClick={() => setMenuOpen(false)}>
              <LayoutDashboard className="h-4 w-4" />
              {t('nav.dashboard')}
            </NavLink>
            <NavLink to="/board" className={navLinkClass} onClick={() => setMenuOpen(false)}>
              <Kanban className="h-4 w-4" />
              {t('nav.board')}
            </NavLink>
            <NavLink to="/resumes" className={navLinkClass} onClick={() => setMenuOpen(false)}>
              <FileText className="h-4 w-4" />
              {t('nav.resumes')}
            </NavLink>
          </div>
        </div>
      )}
    </header>
  )
}
