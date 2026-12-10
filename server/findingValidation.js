import { object,text,enumeration,list,url,date,invalid } from '../lib/api/primitives'
import { SEVERITIES,FINDING_FIELDS } from '../lib/reports/contracts'
export function findings(value) {
 return list(value,'findings',finding=>{
  object(finding,FINDING_FIELDS,['title','severity'])
  const result={}
  for(const [key,value] of Object.entries(finding)) {
   if(key==='severity')result[key]=enumeration(value,key,SEVERITIES)
   else if(key==='cvss_score') {if(value!==null&&(typeof value!=='number'||!Number.isFinite(value)||value<0||value>10||!Number.isInteger(value*10)))invalid('Invalid CVSS score.');result[key]=value}
   else if(key==='references')result[key]=list(value,key,v=>url(v,'reference'),24)
   else if(key==='target_date')result[key]=date(value,key,true)
   else result[key]=text(value,key,key==='title'?250:12000,key==='title')
  }
  return result
 },64)
}
