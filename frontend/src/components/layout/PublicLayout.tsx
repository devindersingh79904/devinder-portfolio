import { useEffect } from 'react'
import { Outlet, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { API_ROUTES, QUERY_KEYS, ROUTES, SECTIONS, sectionHref } from '@/constants'
import type { SectionId } from '@/constants'
import { api } from '@/services/api'
import { usePageViewTracker, setAnalyticsEnabled } from '@/services/analytics'
import { useTheme } from '@/lib/useTheme'
import { PortfolioNav } from './PortfolioNav'
import type { FeatureFlag, Profile, SiteSettings } from '@/types'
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
    queryFn: () => api.get<SiteSettings>(API_ROUTES.SETTINGS),
  })
  const s: SiteSettings = settingsResp?.data ?? {}
  const on = (flag: FeatureFlag) => s[flag] ?? true

  const { data: profileResp } = useQuery({
    queryKey: QUERY_KEYS.PUBLIC_PROFILE,
    queryFn: () => api.get<Profile>(API_ROUTES.PROFILE),
  })
  const profile = profileResp?.data
  const showResume = on('resumeEnabled') && !!profile?.resumeUrl

  useEffect(() => {
    if (settingsResp?.data) setAnalyticsEnabled(s.analyticsEnabled ?? true)
  }, [settingsResp]) // eslint-disable-line react-hooks/exhaustive-deps

  const navSections: Array<{ id: SectionId; label: string; flag: FeatureFlag | null }> = [
    { id: SECTIONS.HOME, label: 'Home', flag: null },
    { id: SECTIONS.ABOUT, label: 'About', flag: null },
    { id: SECTIONS.EXPERIENCE, label: 'Experience', flag: 'experienceEnabled' },
    { id: SECTIONS.PROJECTS, label: 'Projects', flag: 'projectsEnabled' },
    { id: SECTIONS.SKILLS, label: 'Skills', flag: 'skillsEnabled' },
    { id: SECTIONS.EDUCATION, label: 'Education', flag: 'educationEnabled' },
    { id: SECTIONS.CERTIFICATIONS, label: 'Certs', flag: 'certificationsEnabled' },
    { id: SECTIONS.CONTACT, label: 'Contact', flag: 'contactEnabled' },
  ]
  const visibleSections = navSections.filter((i) => !i.flag || on(i.flag))

  return (
    <div className="pf" data-theme={theme}>
      <div className="pf-grid" />

      {/* Full anchors so a click from a sub-page navigates Home and scrolls. */}
      <PortfolioNav
        logo={
          <Link to={ROUTES.HOME} className="pf-logo">
            <span className="pf-logo-badge">DP</span>
            <span className="pf-logo-text">Portfolio</span>
          </Link>
        }
        sections={visibleSections}
        hrefFor={(id) => `/${sectionHref(id)}`}
        showJdMatch={on('jdMatchEnabled')}
        showResume={showResume}
        theme={theme}
        toggleTheme={toggleTheme}
      />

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
