import Head from 'next/head'
import Link from 'next/link'
import db from '@/lib/db'
import { uuid } from '@/lib/api/validation'
import { checkAuth } from '@/lib/authGuard'
import { publicPage } from '@/lib/publicPage'
import ReportForm from '@/components/reports/ReportForm'
export const getServerSideProps=publicPage(async({req,res,params})=>{res.setHeader('X-Robots-Tag','noindex, nofollow');if(!await checkAuth(req,{throwOnUnavailable:true}))return {redirect:{destination:'/login',permanent:false}};try{uuid(params.id)}catch{return {notFound:true}};const row=(await db.query('SELECT * FROM reports WHERE id=$1',[params.id])).rows[0];if(!row)return {notFound:true};return {props:JSON.parse(JSON.stringify({initial:row,adminPath:(process.env.ADMIN_PATH||'admin').trim()}))}})
export default function EditReport({initial,adminPath,unavailable}) {return <main id="main-content"><Head><title>Edit report — NEON Studio</title><meta name="robots" content="noindex,nofollow"/></Head>{unavailable?<p>Studio temporarily unavailable.</p>:<><Link href={`/${adminPath}/reports`}>Reports</Link><h1 className="text-3xl p-6">Edit report</h1><ReportForm initial={initial} adminPath={adminPath}/></>}</main>}
