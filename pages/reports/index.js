import EcosystemMarks from '@/components/ecosystem/EcosystemMarks'
import PublicFrame from '@/components/layout/PublicFrame'
import Icon from '@/components/Icon'
import { humanLabel } from '@/lib/content/presentation'
import Link from 'next/link'
import Head from 'next/head'
import db from '@/lib/db'
import { publicPage } from '@/lib/publicPage'
export const getServerSideProps=publicPage(async()=>({props:JSON.parse(JSON.stringify({reports:(await db.query("SELECT slug,public_title AS title,public_summary AS summary,report_type,public_ecosystem_ids AS ecosystem_ids FROM reports WHERE published=true AND classification='public' ORDER BY updated_at DESC LIMIT 100")).rows}))}))
export default function Reports({reports=[],unavailable}) {
 return <PublicFrame className="reports-archive"><Head><title>Security Reports — NEON</title><meta name="description" content="Public security assessment and audit reports, with scope, evidence and limitations."/></Head><header className="archive-heading shell"><h1>Assessments.<br/><span>With context.</span></h1><p>Published security reports and investigations. Each edition keeps its methodology, findings and limitations visible.</p></header><div className="shell archive-content"><div className="archive-toolbar"><p>Approved public editions</p><Link className="text-link" href="/labs?type=reports">Search and filter reports</Link></div>{unavailable?<div className="empty-state"><h2>Reports temporarily unavailable.</h2><p>Please try again shortly.</p></div>:reports.length?reports.map(report=><article key={report.slug} className="journal-entry"><p className="entry-kind">{humanLabel(report.report_type)}</p><div><h2><Link href={'/reports/'+report.slug}>{report.title}</Link></h2><p>{report.summary}</p><EcosystemMarks ids={report.ecosystem_ids} compact/></div><Icon name="diagonal" size={18}/></article>):<div className="empty-state"><h2>No public reports yet.</h2><p>Reports appear here only after the public edition has been reviewed and published. Private working assessments are never listed.</p><Link className="button button-outline" href="/labs">Explore published labs</Link></div>}</div></PublicFrame>
}
