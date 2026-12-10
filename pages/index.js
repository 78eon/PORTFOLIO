import { WRITEUP_CATEGORIES } from '@/lib/content/contracts'
import { publicPage } from '@/lib/publicPage'
import { withAvailability } from '@/components/ContentAvailability'
import { publicCertification } from '@/lib/certificationSecurity'
import { dateOnly } from '@/lib/date'
import { useState } from 'react'
import Head from 'next/head'
import Link from 'next/link'
import WriteupCard from '@/components/WriteupCard'
import SiteHeader from '@/components/layout/SiteHeader'
import SiteFooter from '@/components/layout/SiteFooter'
import Hero from '@/components/home/Hero'
import CyberExplorer from '@/components/cyber/CyberExplorer'
import ContactForm from '@/components/home/ContactForm'
import Icon from '@/components/Icon'
import db from '@/lib/db'

import { humanLabel } from '@/lib/content/presentation'
const CATEGORIES = ['All', ...WRITEUP_CATEGORIES]
const date = value => new Date(value).toLocaleDateString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'})
function Certification({ cert: rawCert }) {
  const cert = publicCertification(rawCert)
  const content = (
    <>
      <div className="cert-badge">
        {cert.badge_url ? (
          <img
            src={cert.badge_url}
            alt=""
            width="64"
            height="64"
            loading="lazy"
          />
        ) : (
          <Icon name="shield" size={32} />
        )}
      </div>
      <div>
        <h3>{cert.name}</h3>
        <p>{cert.issuer}</p>
        <span>
          Issued {date(cert.issue_date)}
          {cert.expiry_date && ` · Expires ${date(cert.expiry_date)}`}
        </span>
        {cert.credential_url && (
          <span className="credential-link">
            Verify credential <Icon name="diagonal" size={13} />
          </span>
        )}
      </div>
    </>
  )
  return cert.credential_url ? (
    <a
      className="certification"
      href={cert.credential_url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {content}
    </a>
  ) : (
    <div className="certification">{content}</div>
  )
}

async function loadPublicPage() {
  const [labs,credentials,assessments,notes]=await Promise.all([
    db.query('SELECT id,title,slug,category,lab_date,overview FROM writeups WHERE published=true ORDER BY lab_date DESC LIMIT 100'),
    db.query('SELECT * FROM certifications ORDER BY sort_order ASC,issue_date DESC'),
    db.query("SELECT slug,public_title AS title,public_summary AS summary,report_type FROM reports WHERE published=true AND classification='public' ORDER BY updated_at DESC LIMIT 3"),
    db.query('SELECT slug,title,summary,note_date FROM notes WHERE published=true ORDER BY note_date DESC LIMIT 3'),
  ])
  return {props:{writeups:labs.rows.map(r=>({...r,lab_date:dateOnly(r.lab_date)})),certifications:credentials.rows.map(publicCertification).map(r=>({...r,created_at:r.created_at?.toISOString()??null,issue_date:dateOnly(r.issue_date)??null,expiry_date:dateOnly(r.expiry_date)??null})),reports:assessments.rows,notes:notes.rows.map(r=>({...r,note_date:dateOnly(r.note_date)}))}}
}
export const getServerSideProps=publicPage(loadPublicPage)
function Home({writeups,certifications,reports=[],notes=[]}) {
  const [filter,setFilter]=useState('All')
  const visible=(filter==='All'?writeups:writeups.filter(w=>w.category===filter)).slice(0,6)
  return <><Head><title>NEON — Security Labs, Assessments &amp; Field Notes</title><meta name="description" content="An independent cybersecurity laboratory documenting practical experiments, security assessments and technical field notes."/></Head><SiteHeader home/><main id="main-content" tabIndex={-1}>
    <Hero/>
    <section id="research" className="shell section home-fieldwork" aria-labelledby="research-heading"><span id="featured"/>
      <div className="section-heading"><div><h2 id="research-heading">From the laboratory.</h2><p>Practical exercises. Clear scope. Evidence worth keeping.</p></div><Link href="/labs" className="text-link">Browse all labs <Icon name="diagonal" size={16}/></Link></div>
      <div className="filter-bar" role="group" aria-label="Filter research by category">{CATEGORIES.map(category=><button type="button" key={category} aria-pressed={filter===category} onClick={()=>setFilter(category)}>{category}</button>)}</div>
      <p className="sr-only" role="status">{visible.length} writeups shown.</p>
      {visible.length?<div className="home-lab-list research-grid">{visible.map(w=><WriteupCard key={w.id} writeup={w}/>)}</div>:<div className="empty-state"><h3>{writeups.length?`No ${filter} writeups yet.`:'The laboratory notebook is open.'}</h3><p>{writeups.length?'Try another category to explore the archive.':'Completed writeups appear here only after publication. Explore the educational Knowledge Lab below.'}</p>{filter!=='All'&&<button className="text-link" onClick={()=>setFilter('All')}>Show all research <Icon/></button>}</div>}
    </section>
    {reports.length>0&&<section className="shell section journal-section"><div className="section-heading"><div><h2>Published assessments.</h2><p>Public editions, with scope and limitations intact.</p></div><Link className="text-link" href="/reports">All reports <Icon name="diagonal" size={16}/></Link></div><div className="journal-list">{reports.map(report=><article key={report.slug} className="journal-entry"><p className="entry-kind">{humanLabel(report.report_type)}</p><div><h3><Link href={'/reports/'+report.slug}>{report.title}</Link></h3><p>{report.summary}</p></div><Link className="entry-open" href={'/reports/'+report.slug} aria-label={'Read '+report.title}><Icon name="diagonal"/></Link></article>)}</div></section>}
    <CyberExplorer writeups={writeups}/>
    {notes.length>0&&<section className="shell section journal-section"><div className="section-heading"><div><h2>Notes from the field.</h2><p>The concepts and commands behind the practical work.</p></div><Link href="/notes" className="text-link">All Field Notes <Icon name="diagonal" size={16}/></Link></div><div className="journal-list">{notes.map(note=><article key={note.slug} className="journal-entry"><p className="entry-kind">{date(note.note_date)}</p><div><h3><Link href={'/notes/'+note.slug}>{note.title}</Link></h3><p>{note.summary}</p></div><Link className="entry-open" href={'/notes/'+note.slug} aria-label={'Read '+note.title}><Icon name="diagonal"/></Link></article>)}</div></section>}
        {certifications.length > 0 && (
          <section
            className="shell section"
            aria-labelledby="credentials-heading"
          >
            <div className="section-heading">
              <div>
                <h2 id="credentials-heading">Learning, with evidence.</h2>
                <p>Certifications and credentials along the way.</p>
              </div>
            </div>
            <div className="certifications-grid">
              {certifications.map((cert) => (
                <Certification key={cert.id} cert={cert} />
              ))}
            </div>
          </section>
        )}
        <section
          id="about"
          className="shell section about-section"
          aria-labelledby="about-heading"
        >
          <div>
            <h2 id="about-heading">
              Stay curious.
              <br />
              <span>Go a little deeper.</span>
            </h2>
          </div>
          <div className="about-copy">
            <p>
              I&apos;m a cybersecurity student documenting what I learn by
              doing: practical labs, capture-the-flag challenges, and
              vulnerability research.
            </p>
            <p>
              This is my working notebook. A place to connect the concepts with
              the commands, keep the evidence, and make the lessons useful to
              someone else.
            </p>
            <Link href="/notes" className="text-link">
              More from the notebook <Icon name="diagonal" />
            </Link>
          </div>
        </section>
        <section
          id="contact"
          className="contact-section"
          aria-labelledby="contact-heading"
        >
          <div className="shell contact-inner">
            <div className="contact-intro">
              <h2 id="contact-heading">
                Good questions
                <br />
                start conversations<span className="heading-dot">.</span>
              </h2>
              <p>
                A question about a writeup, a shared research interest, or
                something worth exploring together? Get in touch.
              </p>
              <a
                className="text-link"
                href="https://github.com/78eon"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="github" /> Find me on GitHub{' '}
                <Icon name="diagonal" size={15} />
              </a>
            </div>
            <ContactForm />
          </div>
        </section>
</main><SiteFooter/></>
}
export default withAvailability(Home)
