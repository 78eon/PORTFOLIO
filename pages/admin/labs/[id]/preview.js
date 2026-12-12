import Head from 'next/head'
import db from '@/lib/db'
import { checkAuth } from '@/lib/authGuard'
import { uuid } from '@/lib/api/validation'
import { publicPage } from '@/lib/publicPage'
import { presentReport } from '@/server/reportPresentation'
import ReportView from '@/components/reports/ReportView'
import { LAB_SECTIONS } from '@/lib/content/contracts'
export const getServerSideProps=publicPage(async({req,res,params})=>{
 res.setHeader('X-Robots-Tag','noindex, nofollow')
 if(!await checkAuth(req,{throwOnUnavailable:true}))return {redirect:{destination:'/login',permanent:false}}
 try{uuid(params.id)}catch{return {notFound:true}}
 const row=(await db.query('SELECT * FROM writeups WHERE id=$1',[params.id])).rows[0]
 if(!row)return {notFound:true}
 const sections=[['Overview',row.overview],['Authorisation and environment',row.lab_environment],['Entry point',row.attack_vector],['Technical walkthrough',row.exploitation_walkthrough],['Remediation / recommendations',row.mitigation],['Lessons learned',row.key_takeaways],['Markdown report',row.report_markdown],...LAB_SECTIONS.map(key=>[key.replaceAll('_',' '),row.lab_details?.[key]])].map(([title,content])=>({title,content:content||''}))
 return {props:JSON.parse(JSON.stringify({report:presentReport({title:row.title,ecosystem_ids:row.ecosystem_ids,report_type:row.lab_details?.category||row.category,preview:true,sections,findings:row.lab_details?.findings||[]})}))}
})
export default function LabPreview({report,unavailable}) {return <main id="main-content"><Head><title>Private laboratory preview — NEON</title><meta name="robots" content="noindex,nofollow"/></Head>{unavailable?<p>Preview temporarily unavailable.</p>:<ReportView report={report}/>}</main>}
