import { validEcosystemIds } from '../ecosystem/ids'
import { findings } from '../../server/findingValidation'
import { LAB_CATEGORIES,LAB_SECTIONS } from '../content/contracts'
import { WRITEUP_CATEGORIES, NOTE_CATEGORIES, contentFields } from '../content/contracts'
export { WRITEUP_CATEGORIES, NOTE_CATEGORIES, contentFields } from '../content/contracts'
import { domainToASCII } from 'node:url'
export { invalid,object,text,date,uuid,integer,enumeration,bool,list,url } from './primitives'
import { invalid,object,text,date,uuid,integer,enumeration,bool,list,url } from './primitives'
export const tag = value => {
  object(value,['name','color'],['name'])
  const name=text(value.name,'name',100,true,true)
  const color=value.color===undefined?'#6b7280':text(value.color,'color',7)
  if(!/^#[a-f0-9]{6}$/i.test(color))invalid('Color must use #RRGGBB.')
  return {name,color:color.toLowerCase()}
}
export function certification(value) {
  object(value,['name','issuer','issue_date','expiry_date','credential_url','badge_url','sort_order'],['name','issuer','issue_date'])
  const result={name:text(value.name,'name',250,true,true),issuer:text(value.issuer,'issuer',250,true,true),issue_date:date(value.issue_date,'issue_date'),expiry_date:date(value.expiry_date??null,'expiry_date',true),sort_order:integer(value.sort_order??0,'sort_order',0,1000000)}
  if(result.expiry_date && result.expiry_date<result.issue_date)invalid('Expiry date must not precede issue date.')
  for(const key of ['credential_url','badge_url'])result[key]=value[key]===undefined||value[key]===null||value[key]===''?null:url(value[key],key,key==='badge_url')
  return result
}
export function contact(value) {
  object(value,['name','email','message'],['name','email','message'])
  const result={name:text(value.name,'name',200,true,true),email:text(value.email,'email',254,true).trim().toLowerCase(),message:text(value.message,'message',2000,true).trim()}
  const parts=result.email.split('@')
  const local=parts[0],domain=parts.length===2?domainToASCII(parts[1]):''
  if(!local || local.length>64 || !/^[a-z0-9!#$%&'*+\/=?^_`{|}~.-]+$/i.test(local) || local.startsWith('.') || local.endsWith('.') || local.includes('..') ||
      !domain.includes('.') || domain.split('.').some(label=>! /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)))invalid('Invalid email address.')
  result.email=local+'@'+domain
  if(result.email.length>254)invalid('Invalid email address.')
  return result
}
export function query(value,fields=[]) {
  object(value||{},fields)
  const result={...value}
  if(fields.includes('id'))result.id=uuid(result.id)
  if(fields.includes('offset') && result.offset!==undefined){
    if(typeof result.offset!=='string'||!/^\d{1,7}$/.test(result.offset))invalid('Invalid offset.')
    integer(Number(result.offset),'offset',0,1000000)
  }
  if(fields.includes('ids') && result.ids!==undefined){
    if(typeof result.ids!=='string')invalid('Invalid ids.')
    if(result.ids)list(result.ids.split(','),'ids',v=>uuid(v))
  }
  return result
}
export function credentials(value) {
  object(value,['password','otp','recovery_code'],['password'])
  const result={password:text(value.password,'password',1024,true)}
  if(value.otp!==undefined){if(typeof value.otp!=='string'||!/^\d{6}$/.test(value.otp))invalid('Invalid authentication code.');result.otp=value.otp}
  if(value.recovery_code!==undefined){if(typeof value.recovery_code!=='string'||!/^[a-f0-9]{32}$/.test(value.recovery_code))invalid('Invalid recovery code.');result.recovery_code=value.recovery_code}
  if(result.otp&&result.recovery_code)invalid('Provide one second factor.')
  return result
}
export function empty(value) { return object(value,[]) }
export function evidence(value,operation) {
  if(operation==='sign') {
    object(value,['filename','bytes','sha256','source_path'],['filename','bytes','sha256'])
    text(value.filename,'filename',160,true);integer(value.bytes,'bytes',1,10485760)
    if(typeof value.sha256!=='string'||!/^[a-f0-9]{64}$/.test(value.sha256))invalid('Invalid checksum.')
    if(value.source_path!==undefined)text(value.source_path,'source_path',240,true)
  } else if(operation==='complete'){object(value,['id'],['id']);uuid(value.id)}
  else {
    object(value,operation==='POST'?['caption','reviewed']:['caption'],['caption'])
    text(value.caption,'caption',1000)
    if(operation==='POST')bool(value.reviewed,'reviewed')
  }
  return value
}
export function contentInput(value,kind) {
  object(value,[...contentFields[kind],'security_reviewed','sensitive_details_reviewed'])
  if(!Object.keys(value).length)invalid('Provide at least one content field.')
  const result={...value}
  for(const [key,v]of Object.entries(value)){
    if(key==='lab_details'){
      object(v,['format','category','status','findings',...LAB_SECTIONS])
      result[key]={}
      if(Object.keys(v).length){
        result[key].format=enumeration(v.format,'lab format',['lab'])
        result[key].category=enumeration(v.category,'lab category',LAB_CATEGORIES)
        result[key].status=enumeration(v.status,'lab status',['planned','in-progress','complete'])
        result[key].findings=findings(v.findings??[])
        for(const field of LAB_SECTIONS)result[key][field]=text(v[field]??'',field,20000)
      }
    } else if(key==='ecosystem_ids'){if(!validEcosystemIds(v))invalid('Invalid ecosystem classifications.');result[key]=[...v]}
    else if(['published','security_reviewed','sensitive_details_reviewed'].includes(key))bool(v,key)
    else if(['tools_used','tags'].includes(key))result[key]=list(v,key,x=>text(x,key,100,true,true))
    else if(key==='evidence_ids')result[key]=list(v,key,x=>uuid(x))
    else if(key==='refs')result[key]=list(v,key,x=>{object(x,['label','url'],['label','url']);return {label:text(x.label,'reference label',500,true),url:url(x.url,'reference URL')}})
    else if(key==='screenshots')result[key]=list(v,key,x=>{object(x,['url','description'],['url','description']);return {url:url(x.url,'screenshot URL'),description:text(x.description,'description',1000)}})
    else if(key==='cvss_score'){
      // Legacy numeric strings from import/editor are an explicit compatibility input.
      if(v!==null&&v!==''&&!(typeof v==='number'||(typeof v==='string'&&/^\d+(?:\.\d)?$/.test(v))))invalid('Invalid CVSS score.')
      if(v!==null&&v!==''&&(!Number.isFinite(Number(v))||Number(v)<0||Number(v)>10||Math.abs(Number(v)*10-Math.round(Number(v)*10))>1e-8))invalid('CVSS must be between 0 and 10.')
      result[key]=v===null||v===''?null:Number(v)
    } else if(key.endsWith('_date'))date(v,key)
    else if(key==='category')enumeration(v,key,kind==='notes'?NOTE_CATEGORIES:WRITEUP_CATEGORIES)
    else if(key.startsWith('impact_'))enumeration(v,key,['None','Low','Medium','High','Critical'])
    else if(key==='difficulty')enumeration(v??'',key,['','Beginner','Intermediate','Advanced','Expert','Easy','Medium','Hard','Insane'])
    else if(key==='slug'){text(v,key,100);if(v&&!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v))invalid('Invalid slug.')}
    else if(v!==null)text(v,key,key==='title'?250:['content','report_markdown','exploitation_walkthrough','examples'].includes(key)?409600:20000,key==='title')
    else if(['title','category','overview','attack_vector','exploitation_walkthrough','mitigation'].includes(key))invalid(`Invalid ${key}.`)
  }
  return result
}
