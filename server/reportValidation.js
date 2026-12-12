import { validEcosystemIds } from '../lib/ecosystem/ids'
import { findings } from './findingValidation'
import { object,text,enumeration,list,url,uuid,date,bool,integer,invalid } from '../lib/api/validation'
import { REPORT_TYPES } from '../lib/reports/contracts'
import { scanSensitive } from '../lib/evidence/policy'
import { markdownReferences } from '../lib/md'
const fields = ['ecosystem_ids','public_ecosystem_ids','title','slug','report_type','status','classification','sections','public_title','public_summary','public_sections','findings','public_findings','tags','related_writeups','published','revision','security_reviewed','sensitive_details_reviewed']
export function sections(value) {return list(value,'sections',section=>{object(section,['title','content'],['title','content']);return {title:text(section.title,'section title',160,true,true),content:text(section.content,'section content',40000)}},32)}
export function reportRequest(value) {return object(value,fields)}
export function reportInput(value,existing=null) {
 reportRequest(value)
 if(!Object.keys(value).length)invalid('Provide report fields.')
 const data={...(existing||{}),...value}
 data.title=text(data.title,'title',250,true,true)
 data.report_type=enumeration(data.report_type,'report type',REPORT_TYPES)
 data.status=enumeration(data.status??'draft','status',['draft','in-progress','complete'])
 data.classification=enumeration(data.classification??'private','classification',['private','restricted','public'])
 data.slug=text(data.slug??'','slug',100)
 if(data.slug&&!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.slug))invalid('Invalid slug.')
 if(existing?.published_at && data.slug!==existing.slug)invalid('Previously published slugs cannot change.')
 data.public_title=text(data.public_title??'','public title',250)
 data.public_summary=text(data.public_summary??'','public summary',3000)
 for(const key of ['sections','public_sections'])data[key]=sections(data[key]??[])
 for(const key of ['findings','public_findings'])data[key]=findings(data[key]??[])
 for(const key of ['ecosystem_ids','public_ecosystem_ids']) {
  data[key]=data[key]===undefined?[]:data[key]
  if(!validEcosystemIds(data[key]))invalid('Invalid ecosystem classifications.')
  data[key]=[...data[key]]
 }
 data.tags=list(data.tags??[],'tags',v=>text(v,'tag',100,true,true),32)
 data.related_writeups=list(data.related_writeups??[],'related labs',v=>uuid(v),24)
 data.published=bool(data.published??false,'published')
 if(value.revision!==undefined)integer(value.revision,'revision',1,2147483647)
 for(const key of ['security_reviewed','sensitive_details_reviewed'])if(value[key]!==undefined)bool(value[key],key)
 if(data.published) {
  if(data.classification!=='public'||!data.public_title.trim()||value.security_reviewed!==true)invalid('Publication requires public classification, a public title and explicit review of the public edition.')
  const edition=JSON.stringify([data.public_title,data.public_summary,data.public_sections,data.public_findings,data.tags])
  const scan=scanSensitive(edition)
  if(scan.blocked)invalid('Remove sensitive values from the public edition.')
  if(scan.warnings&&value.sensitive_details_reviewed!==true)invalid('Review potentially sensitive details in the public edition.')
 }
 // This first report package intentionally accepts links, not embedded media.
 // Public provider URLs do not inherit report confidentiality.
 for(const part of [...data.sections,...data.public_sections])if(markdownReferences(part.content).some(ref=>ref.image))invalid('Report image embedding is not supported. Use reviewed public reference links; confidential media storage is unverified.')
 for(const part of [...data.findings,...data.public_findings])for(const v of Object.values(part))if(typeof v==='string'&&markdownReferences(v).some(ref=>ref.image))invalid('Report findings do not support embedded images.')
 return data
}
