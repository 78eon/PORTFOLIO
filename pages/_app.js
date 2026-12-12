import { useRouter } from 'next/router'
import dynamic from 'next/dynamic'
const StudioNav=dynamic(()=>import('@/components/layout/StudioNav'))
import '@/styles/globals.css'
import '@/styles/publishing.css'
import '@/styles/ecosystem.css'
import CookieBanner from '@/components/CookieBanner'

export default function App({ Component, pageProps }) {
  const {pathname}=useRouter()
  return (
    <>
      <noscript><style>{`@media(max-width:640px){.site-header{position:relative}.header-inner{flex-wrap:wrap;padding-bottom:12px}.menu-toggle{display:none}.site-nav{position:static;display:flex;flex-wrap:wrap;flex-direction:row;width:100%;padding:0;background:transparent;border:0;gap:20px}}`}</style></noscript>
      <a href="#main-content" className="skip-link">Skip to content</a>
      {pageProps.adminPath && pathname!=='/login' ? <div className="studio-shell"><StudioNav adminPath={pageProps.adminPath}/><div className="studio-content"><Component {...pageProps}/></div></div> : <Component {...pageProps}/>}
      <CookieBanner />
    </>
  )
}
