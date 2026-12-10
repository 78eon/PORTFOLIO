import { renderMarkdown } from '../lib/md'
export function presentReport(report) {
 return {...report,sections:report.sections.filter(section=>section.content.trim()).map(section=>({...section,html:renderMarkdown(section.content)})),findings:report.findings.map(finding=>({...finding,details:Object.entries(finding).filter(([key,value])=>!['title','severity','cvss_score'].includes(key)&&value!==null&&value!=='').map(([key,value])=>[key,renderMarkdown(Array.isArray(value)?value.map(url=>`[Reference](${url})`).join('\n\n'):String(value))])}))}
}
