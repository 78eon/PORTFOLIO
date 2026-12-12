import EcosystemMarks from '@/components/ecosystem/EcosystemMarks'
import LabContextSections from '@/components/content/LabContextSections'
import { presentReport } from '@/server/reportPresentation'
import { LAB_SECTIONS } from '@/lib/content/contracts'
import ReferenceList from '@/components/content/ReferenceList'
import { publicPage } from '@/lib/publicPage'
import { withAvailability } from '@/components/ContentAvailability'
import { renderMarkdown } from '@/lib/md'
import { publicRecord } from '@/lib/content/public'
import { dateOnly } from '@/lib/date'
import SiteHeader from '@/components/layout/SiteHeader'
import SiteFooter from '@/components/layout/SiteFooter'
import Head from 'next/head'
import Link from 'next/link'
import CategoryBadge from '@/components/CategoryBadge'
import ImageLightbox from '@/components/ImageLightbox'
import db from '@/lib/db'

const IMPACT_COLOR = {
  None:     'text-[var(--muted)]',
  Low:      'text-blue-400',
  Medium:   'text-yellow-400',
  High:     'text-orange-400',
  Critical: 'text-red-400',
}

const IMPACT_BG = {
  None:     '',
  Low:      'bg-blue-900/10',
  Medium:   'bg-yellow-900/10',
  High:     'bg-orange-900/10',
  Critical: 'bg-red-900/20',
}

const IMPACT_BORDER = {
  None:     'border-[var(--border)]',
  Low:      'border-blue-500/20',
  Medium:   'border-yellow-500/20',
  High:     'border-orange-500/20',
  Critical: 'border-red-500/20',
}

function cvssColor(score) {
  if (score === null || score === undefined) return 'text-[var(--muted)]'
  if (score >= 9.0) return 'text-red-400'
  if (score >= 7.0) return 'text-orange-400'
  if (score >= 4.0) return 'text-yellow-400'
  return 'text-blue-400'
}

function cvssLabel(score) {
  if (score === null || score === undefined) return null
  if (score >= 9.0) return 'Critical'
  if (score >= 7.0) return 'High'
  if (score >= 4.0) return 'Medium'
  if (score >= 0.1) return 'Low'
  return 'None'
}

function Section({ label, children }) {
  return (
    <section className="mb-10">
      <div className="flex items-center gap-3 mb-5">
        <h2 className="text-[var(--foreground)] text-lg font-semibold">{label.replace(/^\/\/ /, "")}</h2>
        <div className="flex-1 h-px bg-gradient-to-r from-[var(--border)] to-transparent" />
      </div>
      {children}
    </section>
  )
}

async function loadPublicPage({ params }) {
  const { rows } = await db.query(
    'SELECT * FROM writeups WHERE slug = $1 AND published = true',
    [params.slug]
  )
  if (!rows.length) return { notFound: true }
  const w = publicRecord(rows[0])

  let screenshots = w.screenshots || []
  if (!screenshots.length && w.screenshot_urls?.length) {
    screenshots = w.screenshot_urls.map(url => ({ url, description: '' }))
  }

  return {
    props: {
      labPresentation: w.lab_details?.format==='lab'?presentReport({title:'Laboratory context',report_type:w.lab_details.category,sections:LAB_SECTIONS.map(key=>({title:key.replaceAll('_',' '),content:w.lab_details[key]||''})),findings:w.lab_details.findings||[]}):null,
      writeup: {
        ...w,
        lab_date: dateOnly(w.lab_date),
        created_at: w.created_at.toISOString(),
        updated_at: w.updated_at.toISOString(),
        refs: w.refs || [],
        tools_used: w.tools_used || [],
        tags: w.tags || [],
        screenshots,
        cvss_score: w.cvss_score ?? null,
        difficulty: w.difficulty || null,
        lab_environment: w.lab_environment || null,
        key_takeaways: w.key_takeaways || null,
      },
    },
  }
}

export const getServerSideProps = publicPage(loadPublicPage)

function WriteupDetail({ writeup, labPresentation }) {
  const date = new Date(writeup.lab_date).toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC',
  })

  return (
    <>
      <Head>
        <title>{writeup.title} — Security Research</title>
        <meta name="description" content={writeup.overview?.slice(0, 160)} />
      </Head>

      <div className="reading-surface min-h-screen bg-[var(--background)] text-white">

        <SiteHeader />

        <main id="main-content" tabIndex={-1} className="max-w-4xl mx-auto px-6 pt-14 pb-24">


          {/* Header */}
          <div className="mb-12 relative">
            {/* Glow accent */}
            <div className="absolute -top-8 -left-8 w-64 h-64 bg-[var(--accent)]/3 blur-[80px] rounded-full pointer-events-none" />

            <div className="relative">
              <div className="flex flex-wrap items-center gap-3 mb-5">
                <CategoryBadge category={writeup.category} />
                {writeup.difficulty && (
                  <span className="text-[var(--muted)] text-xs font-mono border border-[var(--border)] bg-[var(--surface)] px-3 py-1 rounded-full">
                    {writeup.difficulty}
                  </span>
                )}
                <time className="text-[var(--muted)] text-xs font-mono">{date}</time>
              </div>

              <h1 className="text-3xl md:text-4xl font-black text-white leading-tight mb-5 tracking-tight">
                {writeup.title}
              </h1>

              {writeup.tags?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {writeup.tags.map(tag => (
                    <span key={tag} className="text-[var(--accent)] text-xs font-mono border border-[var(--accent)]/20 bg-[var(--accent)]/5 px-2.5 py-1 rounded-full">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <EcosystemMarks ids={writeup.ecosystem_ids}/>
          {/* Meta bar */}
          {(writeup.cvss_score !== null || writeup.lab_environment) && (
            <div className="flex flex-wrap gap-6 mb-10 border border-[var(--border)] bg-[var(--surface)] rounded-xl px-6 py-5">
              {writeup.cvss_score !== null && (
                <div>
                  <p className="text-[var(--muted)] text-xs font-mono tracking-widest mb-1.5">CVSS SCORE</p>
                  <div className="flex items-baseline gap-2">
                    <span className={`font-black font-mono text-2xl ${cvssColor(writeup.cvss_score)}`}>
                      {parseFloat(writeup.cvss_score).toFixed(1)}
                    </span>
                    <span className={`text-xs font-mono ${cvssColor(writeup.cvss_score)}`}>
                      {cvssLabel(writeup.cvss_score)}
                    </span>
                  </div>
                </div>
              )}
              {writeup.lab_environment && (
                <div>
                  <p className="text-[var(--muted)] text-xs font-mono tracking-widest mb-1.5">LAB ENVIRONMENT</p>
                  <p className="text-[var(--secondary)] text-sm font-mono">{writeup.lab_environment}</p>
                </div>
              )}
            </div>
          )}

          {/* Overview */}
          <Section label={writeup.lab_details?.format==='lab'?'OVERVIEW':'VULNERABILITY OVERVIEW'}>
            <p className="text-[var(--secondary)] leading-relaxed text-[15px]">{writeup.overview}</p>
          </Section>

          <LabContextSections presentation={labPresentation} placement="before"/>
          {/* Impact */}
          {(!writeup.lab_details?.format||['impact_confidentiality','impact_integrity','impact_availability'].some(key=>writeup[key]&&writeup[key]!=='None'))&&<Section label="// IMPACT ASSESSMENT">
            <div className="border border-[var(--border)] bg-[var(--surface)] rounded-xl overflow-hidden">
              {[
                ['Confidentiality', writeup.impact_confidentiality],
                ['Integrity',       writeup.impact_integrity],
                ['Availability',    writeup.impact_availability],
              ].map(([label, level]) => (
                <div
                  key={label}
                  className={`flex items-center justify-between border-b border-[var(--border)] last:border-b-0 px-5 py-4 ${IMPACT_BG[level] || ''}`}
                >
                  <span className="text-[var(--muted)] text-sm font-mono w-36">{label}</span>
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${
                      level === 'Critical' ? 'bg-red-400' :
                      level === 'High' ? 'bg-orange-400' :
                      level === 'Medium' ? 'bg-yellow-400' :
                      level === 'Low' ? 'bg-blue-400' : 'bg-[var(--border)]'
                    }`} />
                    <span className={`font-bold text-sm font-mono ${IMPACT_COLOR[level] || IMPACT_COLOR.None}`}>
                      {level || 'None'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Section>}

          {/* Attack vector */}
          {writeup.attack_vector&&<Section label="// ATTACK VECTOR / ENTRY POINT">
            <p className="text-[var(--secondary)] leading-relaxed text-[15px]">{writeup.attack_vector}</p>
          </Section>}

          {writeup.report_markdown && <Section label="// RESEARCH REPORT"><div className="prose-note" dangerouslySetInnerHTML={{ __html: renderMarkdown(writeup.report_markdown) }} /></Section>}

          {/* Exploitation */}
          <Section label="TECHNICAL WALKTHROUGH">
            <div className="relative bg-[var(--background)] border border-[var(--border)] rounded-xl overflow-hidden">
              <div className="flex items-center gap-2 px-5 py-3 border-b border-[var(--border)] bg-[var(--surface)]">
                <span className="ml-2 text-[var(--muted)] text-xs font-mono">Commands, observations & evidence</span>
              </div>
              <div className="prose-note p-5" dangerouslySetInnerHTML={{ __html: renderMarkdown(writeup.exploitation_walkthrough) }} />
            </div>
          </Section>

          <LabContextSections presentation={labPresentation} placement="after"/>
          {/* Mitigation */}
          {writeup.mitigation&&<Section label="REMEDIATION & DEFENSIVE RECOMMENDATIONS">
            <div className="relative border border-[var(--accent)]/20 bg-[var(--accent)]/5 rounded-xl p-5 overflow-hidden">
              <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-gradient-to-b from-transparent via-[var(--accent)] to-transparent" />
              <p className="text-[var(--secondary)] leading-relaxed text-[15px] pl-4">{writeup.mitigation}</p>
            </div>
          </Section>}

          {/* Key takeaways */}
          {writeup.key_takeaways && (
            <Section label="// KEY TAKEAWAYS">
              <div className="border border-[var(--cyan)]/20 bg-[var(--cyan)]/5 rounded-xl p-5">
                <p className="text-[var(--secondary)] leading-relaxed text-[15px]">{writeup.key_takeaways}</p>
              </div>
            </Section>
          )}

          {/* Tools */}
          {writeup.tools_used?.length > 0 && (
            <Section label="// TOOLS USED">
              <div className="flex flex-wrap gap-2">
                {writeup.tools_used.map(tool => (
                  <span key={tool} className="bg-[var(--surface)] border border-[var(--border)] text-[var(--secondary)] text-xs font-mono px-3 py-1.5 rounded-full hover:border-[var(--border-strong)] hover:text-white transition-all">
                    {tool}
                  </span>
                ))}
              </div>
            </Section>
          )}

          {/* Screenshots */}
          {writeup.screenshots?.length > 0 && (
            <Section label="// SCREENSHOTS / EVIDENCE">
              <ImageLightbox images={writeup.screenshots} />
            </Section>
          )}

          {/* References */}
          {writeup.refs?.length > 0 && (
            <Section label="// REFERENCES">
              <ReferenceList references={writeup.refs} />
            </Section>
          )}

          {/* Footer nav */}
          <div className="border-t border-[var(--surface-secondary)] pt-8 mt-8 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2 text-[var(--muted)] text-sm font-mono hover:text-[var(--accent)] transition-colors group">
              <span className="group-hover:-translate-x-0.5 transition-transform">←</span>
              All writeups
            </Link>
            <span className="text-[var(--muted)] text-xs font-mono">
              {new Date(writeup.updated_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })}
            </span>
          </div>

</main>
        <SiteFooter />
      </div>
    </>
  )
}

export default withAvailability(WriteupDetail)
