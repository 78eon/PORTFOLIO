import { humanLabel } from '@/lib/content/presentation'
export default function FindingView({finding,index}) {
  const audit=Boolean(finding.audit_criteria||finding.control_reference||finding.conformity_status)
  return <section className="finding-document" id={'finding-'+index}>
    <header className="finding-heading"><div><p className="finding-identifier">{finding.finding_id||`Finding ${index+1}`}{audit?' · Control assessment':''}</p><h3>{finding.title}</h3></div>
      <span className={`severity severity-${audit&&finding.conformity_status?'neutral':finding.severity}`}>{audit&&finding.conformity_status?humanLabel(finding.conformity_status):audit&&finding.severity==='not-rated'?'Control review':humanLabel(finding.severity)}</span>
    </header>
    {finding.cvss_score!==undefined&&finding.cvss_score!==null&&<p className="finding-score">CVSS {finding.cvss_version||''} · {finding.cvss_score}</p>}
    <div className="finding-details">{finding.details.filter(([key])=>!['finding_id','cvss_version'].includes(key)).map(([key,html])=><section key={key} className={['demonstrated_impact','observed_behaviour','evidence','observed_control_state'].includes(key)?'finding-observation':''}><h4>{humanLabel(key)}</h4><div className="prose-note" dangerouslySetInnerHTML={{__html:html}}/></section>)}</div>
  </section>
}
