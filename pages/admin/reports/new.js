import Head from 'next/head'
import Link from 'next/link'
import { checkAuth } from '@/lib/authGuard'
import { publicPage } from '@/lib/publicPage'
import ReportForm from '@/components/reports/ReportForm'
export const getServerSideProps=publicPage(async({req,res})=>{res.setHeader('X-Robots-Tag','noindex, nofollow');if(!await checkAuth(req,{throwOnUnavailable:true}))return {redirect:{destination:'/login',permanent:false}};return {props:{adminPath:(process.env.ADMIN_PATH||'admin').trim()}}})
export default function NewReport({adminPath,unavailable}) {return <main id="main-content"><Head><title>New report — NEON Studio</title><meta name="robots" content="noindex,nofollow"/></Head>{unavailable?<p>Studio temporarily unavailable.</p>:<><Link href={`/${adminPath}/reports`}>Reports</Link><h1 className="text-3xl p-6">Create private report</h1><ReportForm adminPath={adminPath}/></>}</main>}
