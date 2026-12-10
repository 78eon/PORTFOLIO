import Link from 'next/link'
import { useRouter } from 'next/router'
import { useState } from 'react'
import { adminRequest } from '@/lib/adminRequest'
export default function StudioNav({adminPath}) {
  const router=useRouter(),[error,setError]=useState('')
  const base='/'+adminPath
  const links=[['Laboratories',base],['Reports & findings',base+'/reports'],['Field Notes',base+'/notes'],['Credentials',base+'/certifications'],['Taxonomy',base+'/tags'],['Messages',base+'/messages']]
  async function logout(){try{await adminRequest('/api/auth/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});router.push('/login')}catch(e){setError(e.message)}}
  return <aside className="studio-navigation">
    <Link className="studio-brand" href={base}>NEON<span>Studio</span></Link>
    <p className="studio-privacy">Private workspace</p>
    <nav aria-label="Studio navigation">{links.map(([label,href],i)=>{
      const route=router.asPath.split('#')[0].split('?')[0]
      const active=i===0?route===base||route.startsWith(base+'/edit')||route===base+'/new':route===href||route.startsWith(href+'/')
      return <Link key={href} href={href} aria-current={active?'page':undefined}>{label}</Link>
    })}</nav>
    <div className="studio-navigation-footer"><Link href="/">View public site</Link><button type="button" onClick={logout}>Sign out</button>{error&&<p role="alert">{error}</p>}</div>
  </aside>
}
