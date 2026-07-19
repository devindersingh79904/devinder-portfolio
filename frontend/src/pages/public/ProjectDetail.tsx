import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/services/api'
import { Seo } from '@/components/Seo'
import { ArrowLeft, ExternalLink, MonitorPlay } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { API_ROUTES, QUERY_KEYS, ROUTES } from '@/constants'
import type { Project } from '@/types'

export function ProjectDetail() {
  const { projectId } = useParams<{ projectId: string }>()

  const { data: response, isLoading, isError } = useQuery({
    queryKey: QUERY_KEYS.PROJECT_DETAIL(projectId!),
    queryFn: () => api.get<Project>(API_ROUTES.PROJECT_DETAIL(projectId as string)),
    enabled: !!projectId,
  })

  if (isLoading) {
    return <p className="pf-page-lead">Loading project details…</p>
  }

  if (isError || !response?.data) {
    return (
      <div>
        <Link to={ROUTES.HOME} className="pf-back">
          <ArrowLeft size={15} /> Back to portfolio
        </Link>
        <h1 className="pf-page-title">Project not found.</h1>
      </div>
    )
  }

  const project = response.data
  const techStack: string[] = Array.isArray(project.techStack) ? project.techStack : []
  const features: string[] = Array.isArray(project.features) ? project.features : []

  const links = [
    project.liveUrl && { label: 'Live project', url: project.liveUrl, icon: ExternalLink },
    project.githubUrl && { label: 'Source code', url: project.githubUrl, icon: ExternalLink },
    project.demoUrl && { label: 'Video demo', url: project.demoUrl, icon: MonitorPlay },
    project.architectureUrl && { label: 'Architecture', url: project.architectureUrl, icon: ExternalLink },
  ].filter(Boolean) as Array<{ label: string; url: string; icon: LucideIcon }>

  return (
    <div style={{ maxWidth: 920 }}>
      <Seo title={`${project.title} — Portfolio`} description={project.shortDescription} />

      <Link to={ROUTES.HOME + '#projects'} className="pf-back">
        <ArrowLeft size={15} /> Back to projects
      </Link>

      <div className="pf-eyebrow">{project.isFeatured ? 'FEATURED PROJECT' : 'PROJECT'}</div>
      <h1 className="pf-page-title">{project.title}</h1>
      {project.shortDescription && <p className="pf-page-lead">{project.shortDescription}</p>}

      {links.length > 0 && (
        <div className="pf-cta-row" style={{ marginTop: 24 }}>
          {links.map((l, i) => {
            const Icon = l.icon
            return (
              <a
                key={l.label}
                href={l.url}
                target="_blank"
                rel="noreferrer"
                className={i === 0 ? 'pf-btn-primary' : 'pf-btn-ghost'}
              >
                <Icon size={16} /> {l.label}
              </a>
            )
          })}
        </div>
      )}

      <div className="pf-proj-detail-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          <section>
            <h2 className="pf-h3" style={{ fontSize: 20, marginBottom: 12 }}>About the project</h2>
            <div className="pf-card">
              <p className="pf-prose" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
                {project.detailedDescription || 'No detailed description provided.'}
              </p>
            </div>
          </section>

          {project.problemSolved && (
            <section>
              <h2 className="pf-h3" style={{ fontSize: 20, marginBottom: 12 }}>Problem solved</h2>
              <div className="pf-card">
                <p className="pf-prose" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
                  {project.problemSolved}
                </p>
              </div>
            </section>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          {techStack.length > 0 && (
            <section>
              <h3 className="pf-skill-cat-name" style={{ display: 'block', marginBottom: 12 }}>Technologies</h3>
              <div className="pf-tech-row">
                {techStack.map((t) => (
                  <span key={t} className="pf-tech">
                    {t}
                  </span>
                ))}
              </div>
            </section>
          )}

          {features.length > 0 && (
            <section>
              <h3 className="pf-skill-cat-name" style={{ display: 'block', marginBottom: 12 }}>Key features</h3>
              <ul className="pf-list">
                {features.map((f, i) => (
                  <li key={i}>
                    <span className="mark">▹</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
