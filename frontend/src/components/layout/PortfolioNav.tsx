import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Download, Menu, Moon, Sun, X } from 'lucide-react'
import { ROUTES } from '@/constants'
import type { SectionId } from '@/constants'
import { getResumeDownloadUrl } from '@/services/api'
import { trackEvent } from '@/services/analytics'
import { ANALYTICS_EVENTS } from '@/constants/analyticsEvents'
import type { Theme } from '@/lib/useTheme'

export interface NavSection {
  id: SectionId
  label: string
}

interface PortfolioNavProps {
  /** Branding block rendered on the left (differs between Home and sub-pages). */
  logo: ReactNode
  sections: NavSection[]
  /** Home links to in-page anchors (`#about`); sub-pages link back home (`/#about`). */
  hrefFor: (id: SectionId) => string
  showJdMatch: boolean
  showResume: boolean
  theme: Theme
  toggleTheme: () => void
  /** Home only: tags links so the scroll-spy can mark the active section. */
  spy?: boolean
}

/**
 * Shared public-site nav for the single-page Home and the PublicLayout sub-pages.
 *
 * Above 760px this is one inline row. Below it the section links collapse into a
 * hamburger-toggled drop panel — the section list plus JD Match and Resume is far
 * too wide for a phone, and a horizontally scrolling nav hides items with no
 * affordance. The logo and theme toggle stay visible in the bar at every width.
 */
export function PortfolioNav({
  logo,
  sections,
  hrefFor,
  showJdMatch,
  showResume,
  theme,
  toggleTheme,
  spy = false,
}: PortfolioNavProps) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)

  return (
    <nav className="pf-nav">
      <div className="pf-nav-inner">
        {logo}

        <div className="pf-nav-links" data-open={open} id="pf-nav-menu">
          {sections.map((item) => (
            <a
              key={item.id}
              href={hrefFor(item.id)}
              {...(spy ? { 'data-nav-link': item.id } : {})}
              className="pf-nav-link"
              onClick={close}
            >
              {item.label}
            </a>
          ))}

          {showJdMatch && (
            <Link to={ROUTES.JD_MATCH} className="pf-nav-link pf-nav-cta" onClick={close}>
              JD Match
            </Link>
          )}

          {showResume && (
            <a
              href={getResumeDownloadUrl()}
              target="_blank"
              rel="noreferrer"
              className="pf-nav-link pf-nav-resume"
              onClick={() => {
                trackEvent(ANALYTICS_EVENTS.RESUME_DOWNLOAD)
                close()
              }}
            >
              <Download size={13} /> Resume
            </a>
          )}
        </div>

        <div className="pf-nav-actions">
          <button
            type="button"
            className="pf-theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          <button
            type="button"
            className="pf-nav-burger"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="pf-nav-menu"
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>
    </nav>
  )
}
