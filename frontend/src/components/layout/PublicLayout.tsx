import { useEffect } from 'react'
import { Outlet, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Download, Moon, Sun } from 'lucide-react'
import { API_ROUTES, QUERY_KEYS, ROUTES, SECTIONS, sectionHref } from '@/constants'
import { apiClient, getResumeDownloadUrl } from '@/services/api'
import { usePageViewTracker, setAnalyticsEnabled, trackEvent } from '@/services/analytics'
import { ANALYTICS_EVENTS } from '@/constants/analyticsEvents'
import { useTheme } from '@/lib/useTheme'
import type { Profile } from '@/types'
import '@/pages/public/portfolio.css'

/**
 * Shell for the public sub-pages (Contact, JD Match, Project detail). Mirrors
 * the single-page Home chrome — grid backdrop, portfolio nav, theme toggle,
 * footer — so the whole public site reads as one design. In-page nav links
 * point back to the Home sections; the theme is shared via useTheme().
 */
export function PublicLayout() {
  usePageViewTracker()
  const { theme, toggleTheme } = useTheme()

  const { data: settingsResp } = useQuery({
    queryKey: QUERY_KEYS.PUBLIC_SETTINGS,
    queryFn: () => apiClient.get(API_ROUTES.SETTINGS),
  })
  const s = (settingsResp as any)?.data || {}
  const on = (flag: string) => s[flag] ?? true

  const { data: profileResp } = useQuery({
    queryKey: QUERY_KEYS.PUBLIC_PROFILE,
    queryFn: () => apiClient.get(API_ROUTES.PROFILE),
  })
  const profile = (profileResp as any)?.data as Profile | undefined
  const showResume = on('resumeEnabled') && !!profile?.resumeUrl

  useEffect(() => {
    if ((settingsResp as any)?.data) setAnalyticsEnabled(s.analyticsEnabled ?? true)
  }, [settingsResp]) // eslint-disable-line react-hooks/exhaustive-deps

  const navSections = [
    { id: SECTIONS.HOME, label: 'Home', flag: null },
    { id: SECTIONS.ABOUT, label: 'About', flag: null },
    { id: SECTIONS.EXPERIENCE, label: 'Experience', flag: 'experienceEnabled' },
    { id: SECTIONS.PROJECTS, label: 'Projects', flag: 'projectsEnabled' },
    { id: SECTIONS.SKILLS, label: 'Skills', flag: 'skillsEnabled' },
    { id: SECTIONS.EDUCATION, label: 'Education', flag: 'educationEnabled' },
    { id: SECTIONS.CERTIFICATIONS, label: 'Certs', flag: 'certificationsEnabled' },
    { id: SECTIONS.CONTACT, label: 'Contact', flag: 'contactEnabled' },
  ].filter((i) => !i.flag || on(i.flag))

  return (
    <div className="pf" data-theme={theme}>
      <div className="pf-grid" />

      <nav className="pf-nav">
        <div className="pf-nav-inner">
          <Link to={ROUTES.HOME} className="pf-logo">
            <span className="pf-logo-badge">DP</span>
            <span className="pf-logo-text">Portfolio</span>
          </Link>
          <div className="pf-nav-links">
            {/* Full anchors so a click from a sub-page navigates Home and scrolls. */}
            {navSections.map((item) => (
              <a key={item.id} href={`/${sectionHref(item.id as any)}`} className="pf-nav-link">
                {item.label}
              </a>
            ))}
            {on('jdMatchEnabled') && (
              <Link to={ROUTES.JD_MATCH} className="pf-nav-link pf-nav-cta">
                JD Match
              </Link>
            )}
            {showResume && (
              <a
                href={getResumeDownloadUrl()}
                target="_blank"
                rel="noreferrer"
                className="pf-nav-link pf-nav-resume"
                onClick={() => trackEvent(ANALYTICS_EVENTS.RESUME_DOWNLOAD)}
              >
                <Download size={13} /> Resume
              </a>
            )}
            <button
              type="button"
              className="pf-theme-toggle"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>
      </nav>

      <main className="pf-container pf-page">
        <Outlet />
      </main>

      <div className="pf-container">
        <div className="pf-footer" style={{ marginTop: 0, paddingBottom: 40 }}>
          © {new Date().getFullYear()} Portfolio
        </div>
      </div>
    </div>
  )
}
