import EcosystemMarks from '@/components/ecosystem/EcosystemMarks'
import Link from 'next/link'
import { humanLabel,displayDate } from '@/lib/content/presentation'
import FindingView from './FindingView'
export default function ReportView({report,embedded=false}) {
  const Title=embedded?'h2':'h1'
  const prefix=embedded?'lab-context-':'report-section-'
  const edition=report.edition||(report.preview?'Private working preview':'Approved public edition')
  return <article className={`report-document ${embedded?'report-embedded':''}`}>
    <header className="report-cover">
      <div className="report-imprint"><span className="report-wordmark">NEON.</span><span>{humanLabel(report.report_type)}</span></div>
      <Title>{report.title}</Title>
      {report.summary&&<p className="report-deck">{report.summary}</p>}
      <dl className="report-metadata"><div><dt>Edition</dt><dd>{edition}</dd></div>{report.classification&&<div><dt>Classification</dt><dd>{report.classification}</dd></div>}{report.id&&<div><dt>Report identifier</dt><dd className="technical-value">{report.id}</dd></div>}{report.published_at&&<div><dt>Published</dt><dd>{displayDate(report.published_at)}</dd></div>}</dl>
      {report.preview&&<p className="report-confidentiality">{edition.includes('Public')?'PUBLIC EDITION PREVIEW — review before disclosure':'PRIVATE WORKING COPY — authorised access only'}</p>}
    </header>
    <EcosystemMarks ids={report.ecosystem_ids}/>
    <div className="report-reading-grid">
      <nav aria-label="Report contents" className="report-toc"><h2>In this document</h2><ol>{report.sections.map((section,i)=><li key={i}><a href={'#'+prefix+i}>{section.title}</a></li>)}{report.findings.length>0&&<li><a href={'#'+prefix+'findings'}>Findings</a></li>}</ol></nav>
      <div className="report-body">
        {report.sections.map((section,i)=><section key={i} id={prefix+i} className="report-section"><h2>{section.title}</h2><div className="prose-note" dangerouslySetInnerHTML={{__html:section.html}}/></section>)}
        {report.findings.length>0&&<section id={prefix+'findings'} className="report-section"><h2>Findings</h2><p className="report-section-intro">Only the findings included in this edition are shown. Classification is supplied by the author.</p>
          <div className="table-scroll" role="region" aria-label="Findings summary" tabIndex={0}><table className="findings-summary"><caption>Findings in this edition</caption><thead><tr><th scope="col">Identifier</th><th scope="col">Finding</th><th scope="col">Classification</th></tr></thead><tbody>{report.findings.map((finding,i)=><tr key={i}><td>{finding.finding_id||String(i+1)}</td><th scope="row"><a href={'#finding-'+i}>{finding.title}</a></th><td>{finding.conformity_status||humanLabel(finding.severity)}</td></tr>)}</tbody></table></div>
          {report.findings.map((finding,i)=><FindingView key={i} finding={finding} index={i}/>)}</section>}
        {report.related?.length>0&&<section className="report-section"><h2>Related published labs and writeups</h2><ul>{report.related.map(lab=><li key={lab.id}><Link href={'/writeups/'+lab.slug}>{lab.title}</Link></li>)}</ul></section>}
      </div>
    </div>
    <footer className="report-endnote">NEON — Security Labs, Assessments &amp; Field Notes{report.preview&&<p>Saved preview. Exported copies leave application access control.</p>}</footer>
  </article>
}
