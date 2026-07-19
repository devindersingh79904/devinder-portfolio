import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api, getResumeDownloadUrl } from '@/services/api'
import { Seo } from '@/components/Seo'
import { LoadError } from '@/components/LoadError'
import { ArrowLeft, Mail, Phone, Briefcase, Code2, MapPin, Download } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { API_ROUTES, QUERY_KEYS, ROUTES } from '@/constants'
import { trackEvent } from '@/services/analytics'
import { ANALYTICS_EVENTS } from '@/constants/analyticsEvents'
import type { Profile } from '@/types'

export function Contact() {
  const { data: profileResp, isLoading, isError, refetch } = useQuery({
    queryKey: QUERY_KEYS.PUBLIC_PROFILE,
    queryFn: () => api.get<Profile>(API_ROUTES.PROFILE),
  })

  const profile = profileResp?.data

  if (isError) return <LoadError message="Couldn't load contact details." onRetry={() => refetch()} />

  const items = [
    profile?.email && { icon: Mail, label: 'Email', value: profile.email, href: `mailto:${profile.email}` },
    profile?.phone && {
      icon: Phone,
      label: 'Phone',
      value: profile.phone,
      href: `tel:${profile.phone.replace(/\s+/g, '')}`,
    },
    profile?.linkedinUrl && {
      icon: Briefcase,
      label: 'LinkedIn',
      value: profile.linkedinUrl.replace(/^https?:\/\//, ''),
      href: profile.linkedinUrl,
      external: true,
    },
    profile?.githubUrl && {
      icon: Code2,
      label: 'GitHub',
      value: profile.githubUrl.replace(/^https?:\/\//, ''),
      href: profile.githubUrl,
      external: true,
    },
    profile?.location && { icon: MapPin, label: 'Location', value: profile.location },
  ].filter(Boolean) as Array<{ icon: LucideIcon; label: string; value: string; href?: string; external?: boolean }>

  return (
    <div style={{ maxWidth: 760 }}>
      <Seo
        title="Contact — Portfolio"
        description="Get in touch — email, phone, LinkedIn, and GitHub."
        image={profile?.profileImageUrl}
      />

      <Link to={ROUTES.HOME} className="pf-back">
        <ArrowLeft size={15} /> Back to portfolio
      </Link>

      <div className="pf-eyebrow">CONTACT</div>
      <h1 className="pf-page-title">Get in touch.</h1>
      <p className="pf-page-lead">Feel free to reach out through any of the channels below.</p>

      {isLoading ? (
        <p className="pf-page-lead" style={{ marginTop: 28 }}>
          Loading contact details…
        </p>
      ) : (
        <div style={{ marginTop: 32 }}>
          <div className="pf-contactinfo-grid">
            {items.map((item) => {
              const Icon = item.icon
              const inner = (
                <>
                  <div className="pf-contactinfo-ic">
                    <Icon size={18} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="pf-contactinfo-label">{item.label}</div>
                    <div className="pf-contactinfo-value">{item.value}</div>
                  </div>
                </>
              )
              return item.href ? (
                <a
                  key={item.label}
                  href={item.href}
                  {...(item.external ? { target: '_blank', rel: 'noreferrer' } : {})}
                  className="pf-contactinfo"
                >
                  {inner}
                </a>
              ) : (
                <div key={item.label} className="pf-contactinfo">
                  {inner}
                </div>
              )
            })}
          </div>

          {items.length === 0 && (
            <p className="pf-page-lead" style={{ marginTop: 24 }}>
              Contact details are not available yet.
            </p>
          )}

          {profile?.resumeUrl && (
            <div style={{ marginTop: 28 }}>
              <a
                href={getResumeDownloadUrl()}
                target="_blank"
                rel="noreferrer"
                className="pf-btn-primary"
                onClick={() => trackEvent(ANALYTICS_EVENTS.RESUME_DOWNLOAD)}
              >
                <Download size={18} /> Download resume
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
