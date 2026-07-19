import React, { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api } from '@/services/api'
import { Seo } from '@/components/Seo'
import { ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import { API_ROUTES, ROUTES } from '@/constants'
import { trackEvent } from '@/services/analytics'
import { ANALYTICS_EVENTS } from '@/constants/analyticsEvents'
import type { JDMatchResult } from '@/types'

interface JdMatchRequest {
  jdText: string
  hrName: string
  hrEmail: string
  companyName: string
  roleTitle: string
}

const chipBase: React.CSSProperties = {
  fontFamily: "'JetBrains Mono', monospace",
  fontSize: 12,
  padding: '5px 10px',
  borderRadius: 7,
}

function SkillChips({ skills, tone }: { skills: string[]; tone: 'ok' | 'warn' | 'bad' }) {
  const palette = {
    ok: { color: '#4d7c0f', bg: 'rgba(77,124,15,.12)', border: 'rgba(77,124,15,.3)' },
    warn: { color: '#b45309', bg: 'rgba(180,83,9,.12)', border: 'rgba(180,83,9,.3)' },
    bad: { color: '#b3261e', bg: 'rgba(179,38,30,.12)', border: 'rgba(179,38,30,.3)' },
  }[tone]
  if (!skills || skills.length === 0)
    return <span className="pf-skill-prof">None detected</span>
  return (
    <div className="pf-tech-row">
      {skills.map((s) => (
        <span key={s} style={{ ...chipBase, color: palette.color, background: palette.bg, border: `1px solid ${palette.border}` }}>
          {s}
        </span>
      ))}
    </div>
  )
}

export function JDMatch() {
  const [jdText, setJdText] = useState('')
  const [hrName, setHrName] = useState('')
  const [hrEmail, setHrEmail] = useState('')
  const [company, setCompany] = useState('')
  const [roleTitle, setRoleTitle] = useState('')

  const matchMutation = useMutation({
    mutationFn: (data: JdMatchRequest) => api.post<JDMatchResult>(API_ROUTES.JD_MATCH, data),
    onSuccess: () => {
      toast.success('Analysis complete!')
      trackEvent(ANALYTICS_EVENTS.JD_MATCH_SUBMITTED)
    },
    onError: (err) => toast.error(err?.message || 'Failed to analyze the job description'),
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!jdText) return
    matchMutation.mutate({ jdText, hrName, hrEmail, companyName: company, roleTitle })
  }

  const result = matchMutation.data?.data

  return (
    <div style={{ maxWidth: 900 }}>
      <Seo title="JD Match — Portfolio" description="Paste a job description to see how well the profile matches." />

      <Link to={ROUTES.HOME} className="pf-back">
        <ArrowLeft size={15} /> Back to portfolio
      </Link>

      <div className="pf-eyebrow">JD MATCH</div>
      <h1 className="pf-page-title">Job Description Matcher.</h1>
      <p className="pf-page-lead">
        Are you an HR professional or recruiter? Paste a job description below to see how well my profile matches your
        requirements.
      </p>

      <form onSubmit={handleSubmit} className="pf-card" style={{ marginTop: 32 }}>
        <div className="pf-row2">
          <div className="pf-field">
            <label className="pf-label" htmlFor="hrName">HR / Recruiter name (optional)</label>
            <input id="hrName" className="pf-input" value={hrName} onChange={(e) => setHrName(e.target.value)} placeholder="e.g. Jane Doe" />
          </div>
          <div className="pf-field">
            <label className="pf-label" htmlFor="hrEmail">HR / Recruiter email (optional)</label>
            <input id="hrEmail" type="email" className="pf-input" value={hrEmail} onChange={(e) => setHrEmail(e.target.value)} placeholder="e.g. jane@company.com" />
          </div>
          <div className="pf-field">
            <label className="pf-label" htmlFor="company">Company name (optional)</label>
            <input id="company" className="pf-input" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g. Google" />
          </div>
          <div className="pf-field">
            <label className="pf-label" htmlFor="roleTitle">Role title (optional)</label>
            <input id="roleTitle" className="pf-input" value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} placeholder="e.g. Senior Frontend Engineer" />
          </div>
        </div>
        <div className="pf-field">
          <label className="pf-label" htmlFor="jd">Job description *</label>
          <textarea id="jd" className="pf-textarea" rows={10} value={jdText} onChange={(e) => setJdText(e.target.value)} placeholder="Paste the full job description here…" required />
        </div>
        <button type="submit" className="pf-btn-primary" disabled={matchMutation.isPending}>
          {matchMutation.isPending ? 'Analyzing…' : 'Analyze match →'}
        </button>
      </form>

      {matchMutation.isSuccess && result && (
        <div style={{ marginTop: 40, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <h2 className="pf-h2" style={{ margin: 0 }}>Analysis results</h2>

          <div className="pf-jd-results">
            <div className="pf-card">
              <div className="pf-eyebrow" style={{ marginBottom: 12 }}>MATCH SCORE</div>
              <div className="pf-score">{result.matchScore}%</div>
              {result.summary && <p className="pf-proj-desc" style={{ marginTop: 14 }}>{result.summary}</p>}
            </div>

            <div className="pf-card">
              <div className="pf-eyebrow" style={{ marginBottom: 16 }}>SKILLS ANALYSIS</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <div className="pf-label">Matched</div>
                  <SkillChips skills={result.matchedSkills ?? []} tone="ok" />
                </div>
                <div>
                  <div className="pf-label">Developing</div>
                  <SkillChips skills={result.weakSkills ?? []} tone="warn" />
                </div>
                <div>
                  <div className="pf-label">Missing</div>
                  <SkillChips skills={result.missingSkills ?? []} tone="bad" />
                </div>
              </div>
            </div>
          </div>

          <div className="pf-card">
            <div className="pf-eyebrow" style={{ marginBottom: 16 }}>RELEVANT EXPERIENCE & PROJECTS</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {(result.relevantExperience ?? []).map((e, i) => (
                <div key={`e${i}`} style={{ borderLeft: '2px solid var(--accent)', paddingLeft: 16 }}>
                  <div style={{ fontWeight: 600, color: 'var(--ink)' }}>{e.role}</div>
                  <div className="pf-cert-issuer" style={{ margin: 0 }}>{e.companyName}</div>
                </div>
              ))}
              {(result.relevantProjects ?? []).map((p, i) => (
                <div key={`p${i}`} style={{ borderLeft: '2px solid var(--accent)', paddingLeft: 16 }}>
                  <div style={{ fontWeight: 600, color: 'var(--ink)' }}>Project: {p.title}</div>
                </div>
              ))}
              {(result.relevantExperience ?? []).length === 0 && (result.relevantProjects ?? []).length === 0 && (
                <p className="pf-proj-desc" style={{ margin: 0 }}>No specific matching experience found in profile.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
