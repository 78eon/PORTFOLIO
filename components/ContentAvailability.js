import Head from 'next/head'
export function withAvailability(Page) {
  return function AvailablePage(props) {
    if(props.unavailable)return <><Head><title>Content unavailable — NEON</title><meta name="robots" content="noindex" /></Head><main id="main-content" tabIndex={-1}><h1>Content temporarily unavailable</h1><p role="alert">Please try again later.</p></main></>
    return <Page {...props} />
  }
}
