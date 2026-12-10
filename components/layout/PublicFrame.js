import SiteHeader from './SiteHeader'
import SiteFooter from './SiteFooter'
export default function PublicFrame({children,className=''}) {
  return <><SiteHeader/><main id="main-content" tabIndex={-1} className={`public-page ${className}`}>{children}</main><SiteFooter/></>
}
