import { humanLabel } from '@/lib/content/presentation'
import FindingView from '@/components/reports/FindingView'
const preparation=['learning objectives','authorisation scope','prerequisites','network topology','tools versions','methodology']
export default function LabContextSections({presentation,placement}) {
  if(!presentation)return null
  const sections=presentation.sections.filter(section=>preparation.includes(section.title)===(placement==='before'))
  return <>{sections.map((section,i)=><section key={i} id={'lab-context-'+section.title.replaceAll(' ','-')} className="lab-context-section"><h2>{humanLabel(section.title)}</h2><div className="prose-note" dangerouslySetInnerHTML={{__html:section.html}}/></section>)}
    {placement==='after'&&presentation.findings.length>0&&<section className="lab-context-section" id="lab-findings"><h2>Laboratory findings</h2>{presentation.findings.map((finding,i)=><FindingView key={i} finding={finding} index={i}/>)}</section>}
  </>
}
