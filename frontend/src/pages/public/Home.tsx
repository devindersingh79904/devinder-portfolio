import { useEffect, useMemo, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import { Download, Moon, Sun } from 'lucide-react'
import { api, getResumeDownloadUrl } from '@/services/api'
import { LoadError } from '@/components/LoadError'
import { Seo } from '@/components/Seo'
import { API_ROUTES, QUERY_KEYS, ROUTES, SECTIONS, sectionHref } from '@/constants'
import type { SectionId } from '@/constants'
import { SKILL_CATEGORIES } from '@/constants/enums'
import { ANALYTICS_EVENTS } from '@/constants/analyticsEvents'
import { trackEvent, usePageViewTracker, setAnalyticsEnabled } from '@/services/analytics'
import { logger } from '@/lib/logger'
import { useTheme } from '@/lib/useTheme'
import type { Profile, Project, Experience, Education, Skill, Certification, SiteSettings, FeatureFlag } from '@/types'
import './portfolio.css'

const log = logger.child('home')

const PROFICIENCY_LEVEL: Record<string, number> = { Expert: 96, Advanced: 80, Intermediate: 60, Beginner: 32 }
const levelFor = (p?: string) => (p ? PROFICIENCY_LEVEL[p] ?? 60 : 60)

const CATEGORY_LABEL: Record<string, string> = {
  'Programming Language': 'Languages',
  Backend: 'Backend',
  Frontend: 'Frontend',
  Database: 'Databases',
  Cloud: 'Cloud',
  DevOps: 'DevOps',
  AI: 'AI / LLM',
  Tools: 'Tools',
  Other: 'Other',
}

const MONTH_YEAR: Intl.DateTimeFormatOptions = { month: 'short', year: 'numeric' }

function fmtMonthYear(value?: string): string {
  if (!value) return ''
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', MONTH_YEAR)
}

function experiencePeriod(exp: Experience): string {
  const start = fmtMonthYear(exp.startDate)
  const end = exp.isCurrent || !exp.endDate ? 'Present' : fmtMonthYear(exp.endDate)
  return [start, end].filter(Boolean).join(' — ')
}

function initials(name?: string): string {
  if (!name) return 'DP'
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
}

function firstSentence(text?: string): string {
  if (!text) return ''
  const m = text.match(/^.*?[.!?](?:\s|$)/)
  return (m ? m[0] : text).trim()
}

function accentLastWord(name?: string) {
  const words = (name || '').trim().split(/\s+/)
  if (words.length === 0) return null
  const last = words.pop() as string
  const lead = words.join(' ')
  return (
    <>
      {lead && <>{lead} </>}
      <span className="accent">{last}</span>
    </>
  )
}

const useApi = <T,>(key: readonly unknown[], route: string, enabled = true) =>
  useQuery({ queryKey: key, queryFn: () => api.get<T>(route), enabled })

export function Home() {
  const rootRef = useRef<HTMLDivElement>(null)
  const { theme, toggleTheme } = useTheme()

  usePageViewTracker()

  const settingsQ = useApi<SiteSettings>(QUERY_KEYS.PUBLIC_SETTINGS, API_ROUTES.SETTINGS)
  const flags: SiteSettings = settingsQ.data?.data ?? {}
  const on = (flag: FeatureFlag) => flags[flag] ?? true

  // Mirror the analytics opt-in the shared PublicLayout applies to other pages.
  useEffect(() => {
    if (settingsQ.data?.data) setAnalyticsEnabled(settingsQ.data.data.analyticsEnabled ?? true)
  }, [settingsQ.data])

  const profileQ = useApi<Profile>(QUERY_KEYS.PUBLIC_PROFILE, API_ROUTES.PROFILE)
  const projectsQ = useApi<Project[]>(QUERY_KEYS.PUBLIC_PROJECTS, API_ROUTES.PROJECTS, on('projectsEnabled'))
  const experienceQ = useApi<Experience[]>(QUERY_KEYS.PUBLIC_EXPERIENCE, API_ROUTES.EXPERIENCE, on('experienceEnabled'))
  const educationQ = useApi<Education[]>(QUERY_KEYS.PUBLIC_EDUCATION, API_ROUTES.EDUCATION, on('educationEnabled'))
  const skillsQ = useApi<Skill[]>(QUERY_KEYS.PUBLIC_SKILLS, API_ROUTES.SKILLS, on('skillsEnabled'))
  const certsQ = useApi<Certification[]>(QUERY_KEYS.PUBLIC_CERTS, API_ROUTES.CERTIFICATIONS, on('certificationsEnabled'))

  const profile = profileQ.data?.data
  const projects = useMemo(() => projectsQ.data?.data ?? [], [projectsQ.data])
  const experience = useMemo(() => experienceQ.data?.data ?? [], [experienceQ.data])
  const education = useMemo(() => educationQ.data?.data ?? [], [educationQ.data])
  const skills = useMemo(() => skillsQ.data?.data ?? [], [skillsQ.data])
  const certifications = useMemo(() => certsQ.data?.data ?? [], [certsQ.data])

  // Group skills by category (in the canonical category order) for the skills grid.
  const skillGroups = useMemo(() => {
    return SKILL_CATEGORIES.map((cat) => ({
      category: CATEGORY_LABEL[cat] ?? cat,
      items: skills.filter((s) => s.category === cat),
    })).filter((g) => g.items.length > 0)
  }, [skills])

  // Focus chips = the distinct skill areas the profile actually has data for.
  const focus = useMemo(() => skillGroups.map((g) => g.category).slice(0, 6), [skillGroups])

  // Stat tiles derived from real data (never hardcoded from the design).
  const stats = useMemo(() => {
    const out: Array<{ value: string; label: string }> = []
    if (experience.length) {
      const startYears = experience.map((e) => new Date(e.startDate).getFullYear()).filter((y) => !Number.isNaN(y))
      if (startYears.length) {
        const years = new Date().getFullYear() - Math.min(...startYears)
        if (years > 0) out.push({ value: `${years}+`, label: 'Years of experience' })
      }
    }
    if (projects.length) out.push({ value: `${projects.length}`, label: 'Projects built' })
    if (skills.length) out.push({ value: `${skills.length}`, label: 'Technologies' })
    if (certifications.length) out.push({ value: `${certifications.length}`, label: 'Certifications' })
    return out
  }, [experience, projects, skills, certifications])

  // In-page nav: section anchors filtered by feature flags, in scroll order.
  const navSections = useMemo(() => {
    const items: Array<{ id: SectionId; label: string }> = [{ id: SECTIONS.HOME, label: 'Home' }]
    if (profile?.summary) items.push({ id: SECTIONS.ABOUT, label: 'About' })
    if (on('experienceEnabled') && experience.length) items.push({ id: SECTIONS.EXPERIENCE, label: 'Experience' })
    if (on('projectsEnabled') && projects.length) items.push({ id: SECTIONS.PROJECTS, label: 'Projects' })
    if (on('skillsEnabled') && skillGroups.length) items.push({ id: SECTIONS.SKILLS, label: 'Skills' })
    if (on('educationEnabled') && education.length) items.push({ id: SECTIONS.EDUCATION, label: 'Education' })
    if (on('certificationsEnabled') && certifications.length) items.push({ id: SECTIONS.CERTIFICATIONS, label: 'Certs' })
    if (on('contactEnabled')) items.push({ id: SECTIONS.CONTACT, label: 'Contact' })
    return items
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, experience, projects, skillGroups, education, certifications, flags])

  const loaded = !profileQ.isLoading && !!profile

  useEffect(() => {
    if (profile) log.info('portfolio assembled', {
      projects: projects.length,
      experience: experience.length,
      skills: skills.length,
      education: education.length,
      certifications: certifications.length,
    })
  }, [loaded]) // eslint-disable-line react-hooks/exhaustive-deps

  // Scroll-reveal, skill-bar fill, and active-nav scroll-spy. Wired once content is in the DOM.
  useEffect(() => {
    const root = rootRef.current
    if (!root || !loaded) return

    const reveal = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return
          e.target.classList.add('is-in')
          e.target.querySelectorAll<HTMLElement>('[data-level]').forEach((bar) => {
            bar.style.width = `${bar.getAttribute('data-level')}%`
          })
          reveal.unobserve(e.target)
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' },
    )
    root.querySelectorAll('[data-reveal]').forEach((el) => reveal.observe(el))

    const links = Array.from(root.querySelectorAll<HTMLElement>('[data-nav-link]'))
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return
          links.forEach((l) => l.classList.toggle('is-active', l.getAttribute('data-nav-link') === e.target.id))
        })
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    root.querySelectorAll('section[id]').forEach((s) => spy.observe(s))

    return () => {
      reveal.disconnect()
      spy.disconnect()
    }
  }, [loaded, navSections.length])

  if (profileQ.isLoading) return <div className="p-8 text-center text-muted-foreground">Loading…</div>
  if (profileQ.isError || !profile)
    return <LoadError message="Couldn't load the portfolio. Is the API running?" onRetry={() => profileQ.refetch()} />

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: profile.fullName,
    jobTitle: profile.headline,
    email: profile.email,
    image: profile.profileImageUrl || undefined,
    sameAs: [profile.linkedinUrl, profile.githubUrl].filter(Boolean),
  }

  const contactHref = on('contactEnabled') ? sectionHref(SECTIONS.CONTACT) : `mailto:${profile.email}`
  const showResume = on('resumeEnabled') && !!profile.resumeUrl
  const year = new Date().getFullYear()

  const contactLinks = [
    profile.githubUrl && { label: 'GitHub ↗', url: profile.githubUrl, ext: true },
    profile.linkedinUrl && { label: 'LinkedIn ↗', url: profile.linkedinUrl, ext: true },
    profile.phone && { label: profile.phone, url: `tel:${profile.phone.replace(/\s+/g, '')}` },
    profile.location && { label: profile.location, url: sectionHref(SECTIONS.HOME) },
  ].filter(Boolean) as Array<{ label: string; url: string; ext?: boolean }>

  return (
    <div className="pf" data-theme={theme} ref={rootRef}>
      <Helmet>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </Helmet>
      <Seo
        title={`${profile.fullName} — ${profile.headline}`}
        description={profile.summary || `${profile.fullName} — portfolio`}
        image={profile.profileImageUrl}
        jsonLd={jsonLd}
      />

      <div className="pf-grid" />

      {/* ---- nav ---- */}
      <nav className="pf-nav">
        <div className="pf-nav-inner">
          <a href={sectionHref(SECTIONS.HOME)} className="pf-logo">
            <span className="pf-logo-badge">{initials(profile.fullName)}</span>
            <span className="pf-logo-text">{profile.fullName}</span>
          </a>
          <div className="pf-nav-links">
            {navSections.map((item) => (
              <a key={item.id} href={sectionHref(item.id)} data-nav-link={item.id} className="pf-nav-link">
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

      <div className="pf-container">
        {/* ---- hero ---- */}
        <section id={SECTIONS.HOME} className="pf-hero">
          <div className="pf-badge">
            <span className="pf-badge-dot" />
            <span className="pf-badge-text">
              {profile.location ? `${profile.location} — open to opportunities` : 'Open to opportunities'}
            </span>
          </div>
          <div className="pf-hero-grid">
            <div>
              <h1 className="pf-h1">{accentLastWord(profile.fullName)}</h1>
              <p className="pf-lead">{firstSentence(profile.summary) || profile.headline}</p>
              <div className="pf-cta-row">
                <a href={contactHref} className="pf-btn-primary">
                  Get in touch →
                </a>
                {showResume && (
                  <a
                    href={getResumeDownloadUrl()}
                    target="_blank"
                    rel="noreferrer"
                    className="pf-btn-primary"
                    onClick={() => trackEvent(ANALYTICS_EVENTS.RESUME_DOWNLOAD)}
                  >
                    <Download size={16} /> Download resume
                  </a>
                )}
                {profile.githubUrl && (
                  <a href={profile.githubUrl} target="_blank" rel="noreferrer" className="pf-btn-ghost">
                    GitHub
                  </a>
                )}
                {profile.linkedinUrl && (
                  <a href={profile.linkedinUrl} target="_blank" rel="noreferrer" className="pf-btn-ghost">
                    LinkedIn
                  </a>
                )}
              </div>
            </div>
            <div className="pf-photo-wrap">
              <div className="pf-photo-glow" />
              <div className="pf-photo">
                {profile.profileImageUrl ? (
                  <img src={profile.profileImageUrl} alt={profile.fullName} />
                ) : (
                  <div className="pf-photo-fallback">{initials(profile.fullName)}</div>
                )}
              </div>
            </div>
          </div>

          {stats.length > 0 && (
            <div className="pf-stats" data-reveal>
              {stats.map((s) => (
                <div key={s.label} className="pf-stat">
                  <div className="pf-stat-value">{s.value}</div>
                  <div className="pf-stat-label">{s.label}</div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ---- about ---- */}
        {profile.summary && (
          <section id={SECTIONS.ABOUT} className="pf-section" data-reveal>
            <div className="pf-eyebrow">01 / ABOUT</div>
            <div className="pf-about-grid">
              <h2 className="pf-about-h2">{profile.headline}</h2>
              <div>
                <p className="pf-about-text">{profile.summary}</p>
                {focus.length > 0 && (
                  <div className="pf-chip-row">
                    {focus.map((f) => (
                      <span key={f} className="pf-chip">
                        {f}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* ---- experience ---- */}
        {on('experienceEnabled') && experience.length > 0 && (
          <section id={SECTIONS.EXPERIENCE} className="pf-section" data-reveal>
            <div className="pf-eyebrow">02 / EXPERIENCE</div>
            <h2 className="pf-h2">Where I've worked</h2>
            <div className="pf-exp-list">
              {experience.map((job) => (
                <div key={job.id} className="pf-exp-card">
                  <div>
                    <div className="pf-exp-company">{job.companyName}</div>
                    <div className="pf-exp-role">{job.role}</div>
                    <div className="pf-exp-period">{experiencePeriod(job)}</div>
                    {job.location && <div className="pf-exp-loc">{job.location}</div>}
                  </div>
                  <div>
                    {job.summary && <p className="pf-exp-summary">{job.summary}</p>}
                    {Array.isArray(job.achievements) && job.achievements.length > 0 && (
                      <ul className="pf-achv">
                        {job.achievements.map((a, i) => (
                          <li key={i}>
                            <span className="mark">▹</span>
                            <span>{a}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {Array.isArray(job.techStack) && job.techStack.length > 0 && (
                      <div className="pf-tech-row">
                        {job.techStack.map((t) => (
                          <span key={t} className="pf-tech">
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ---- projects ---- */}
        {on('projectsEnabled') && projects.length > 0 && (
          <section id={SECTIONS.PROJECTS} className="pf-section" data-reveal>
            <div className="pf-eyebrow">03 / PROJECTS</div>
            <h2 className="pf-h2">Selected work</h2>
            <div className="pf-proj-grid">
              {projects.map((p) => {
                const links = [
                  p.liveUrl && { label: 'Live', url: p.liveUrl },
                  p.githubUrl && { label: 'GitHub', url: p.githubUrl },
                  p.demoUrl && { label: 'Demo', url: p.demoUrl },
                ].filter(Boolean) as Array<{ label: string; url: string }>
                return (
                  <div key={p.id} className={`pf-proj-card${p.isFeatured ? ' featured' : ''}`}>
                    <div className="pf-proj-head">
                      <span className="pf-tag">{p.isFeatured ? 'FEATURED' : 'PROJECT'}</span>
                      {links.length > 0 && (
                        <div className="pf-proj-links">
                          {links.map((l) => (
                            <a
                              key={l.label}
                              href={l.url}
                              target="_blank"
                              rel="noreferrer"
                              className="pf-proj-link"
                              onClick={() =>
                                trackEvent(ANALYTICS_EVENTS.PROJECT_CLICKED, undefined, { projectId: p.id, title: p.title })
                              }
                            >
                              {l.label} ↗
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                    <h3 className="pf-h3">
                      <Link
                        to={ROUTES.PROJECT_DETAIL_BUILD(p.id)}
                        style={{ color: 'inherit' }}
                        onClick={() =>
                          trackEvent(ANALYTICS_EVENTS.PROJECT_CLICKED, undefined, { projectId: p.id, title: p.title })
                        }
                      >
                        {p.title}
                      </Link>
                    </h3>
                    {p.shortDescription && <p className="pf-proj-desc">{p.shortDescription}</p>}
                    {Array.isArray(p.techStack) && p.techStack.length > 0 && (
                      <div className="pf-tech-row">
                        {p.techStack.map((t) => (
                          <span key={t} className="pf-tech-sm">
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {/* ---- skills ---- */}
        {on('skillsEnabled') && skillGroups.length > 0 && (
          <section id={SECTIONS.SKILLS} className="pf-section" data-reveal>
            <div className="pf-eyebrow">04 / SKILLS</div>
            <h2 className="pf-h2">Technical toolkit</h2>
            <div className="pf-skill-grid">
              {skillGroups.map((g) => (
                <div key={g.category} className="pf-skill-card">
                  <div className="pf-skill-cat">
                    <span className="pf-skill-cat-dot" />
                    <span className="pf-skill-cat-name">{g.category}</span>
                  </div>
                  <div className="pf-skill-items">
                    {g.items.map((sk) => (
                      <div key={sk.id}>
                        <div className="pf-skill-row">
                          <span className="pf-skill-name">{sk.name}</span>
                          {sk.proficiency && <span className="pf-skill-prof">{sk.proficiency}</span>}
                        </div>
                        <div className="pf-bar">
                          <div className="pf-bar-fill" data-level={levelFor(sk.proficiency)} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ---- education ---- */}
        {on('educationEnabled') && education.length > 0 && (
          <section id={SECTIONS.EDUCATION} className="pf-section" data-reveal>
            <div className="pf-eyebrow">05 / EDUCATION</div>
            <h2 className="pf-h2">Education</h2>
            <div className="pf-edu-grid">
              {education.map((ed) => (
                <div key={ed.id} className="pf-edu-card">
                  {(ed.startYear || ed.endYear) && (
                    <div className="pf-edu-years">
                      {[ed.startYear, ed.endYear].filter(Boolean).join(' — ')}
                    </div>
                  )}
                  <h3 className="pf-edu-degree">{ed.degree}</h3>
                  <div className="pf-edu-inst">
                    {[ed.institutionName, ed.fieldOfStudy].filter(Boolean).join(' · ')}
                  </div>
                  {ed.grade && <div className="pf-grade">Grade {ed.grade}</div>}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ---- certifications ---- */}
        {on('certificationsEnabled') && certifications.length > 0 && (
          <section id={SECTIONS.CERTIFICATIONS} className="pf-section" data-reveal>
            <div className="pf-eyebrow">06 / CERTIFICATIONS</div>
            <h2 className="pf-h2">Certifications</h2>
            <div className="pf-cert-grid">
              {certifications.map((c) => (
                <div key={c.id} className="pf-cert-card">
                  <div className="pf-cert-icon">✦</div>
                  {c.status && (
                    <span className={`pf-cert-status ${c.status === 'Expired' ? 'expired' : 'active'}`}>{c.status}</span>
                  )}
                  <h3 className="pf-cert-title">
                    {c.credentialUrl ? (
                      <a href={c.credentialUrl} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>
                        {c.title}
                      </a>
                    ) : (
                      c.title
                    )}
                  </h3>
                  <div className="pf-cert-issuer">{c.issuer}</div>
                  {Array.isArray(c.skills) && c.skills.length > 0 && (
                    <div className="pf-cert-skills">
                      {c.skills.map((s) => (
                        <span key={s} className="pf-cert-skill">
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ---- contact ---- */}
        {on('contactEnabled') && (
          <section id={SECTIONS.CONTACT} className="pf-contact" data-reveal>
            <div className="pf-contact-card">
              <div className="pf-contact-glow" />
              <div className="pf-contact-inner">
                <div className="pf-eyebrow">07 / CONTACT</div>
                <h2 className="pf-contact-h2">Let's build something.</h2>
                <p className="pf-contact-lead">
                  Have a role, a project, or an idea in mind? I'm always open to a good conversation.
                </p>
                <a href={`mailto:${profile.email}`} className="pf-btn-primary">
                  {profile.email}
                </a>
                <div className="pf-contact-links">
                  {contactLinks.map((l) => (
                    <a
                      key={l.label}
                      href={l.url}
                      {...(l.ext ? { target: '_blank', rel: 'noreferrer' } : {})}
                      className="pf-contact-link"
                    >
                      {l.label}
                    </a>
                  ))}
                  <Link to={ROUTES.CONTACT} className="pf-contact-link">
                    Contact form ↗
                  </Link>
                </div>
              </div>
            </div>
            <div className="pf-footer">
              © {year} {profile.fullName}
              {profile.location ? ` — ${profile.location}` : ''}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
