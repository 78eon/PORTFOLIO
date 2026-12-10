import { mfaConfiguration } from '@/lib/mfa'
import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/router'
import Head from 'next/head'
import { adminRedirect } from '@/lib/adminRedirect'

export function getServerSideProps() {
  let mfaEnabled=true;try{mfaEnabled=mfaConfiguration().enabled}catch{/* fail closed at authentication API */}
  return { props: { mfaEnabled,adminPath: (process.env.ADMIN_PATH || 'admin').trim() } }
}

export default function Login({ adminPath,mfaEnabled }) {
  const [factor,setFactor]=useState(''),[recovery,setRecovery]=useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/auth/check', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password,...(mfaEnabled?{[recovery?'recovery_code':'otp']:factor}:{}) }),
      })
      if (res.ok) await router.push(adminRedirect(router.query.from, adminPath))
      else setError(res.status === 429 ? 'Too many attempts. Try again in 15 minutes.' :
        res.status === 503 ? 'Authentication is temporarily unavailable.' : 'Invalid credentials. Try again.')
    } catch { setError('Unable to connect. Please try again.') }
    finally { setLoading(false) }
  }

  return (
    <>
      <Head><title>Sign in — NEON Studio</title><meta name="robots" content="noindex,nofollow"/></Head>
      <main id="main-content" tabIndex={-1} className="login-page admin-surface min-h-screen bg-[var(--background)] flex items-center justify-center px-4">
        <div className="w-full max-w-sm">
          <div className="border border-[var(--border)] bg-[var(--surface)] rounded-lg p-8">
            <Link href="/" className="login-brand">NEON<span>Studio</span></Link>
            <h1 className="text-white text-xl font-bold mb-6">Sign in to your workspace.</h1><p className="login-description">Manage laboratories, reports and public editions.</p>
            <form onSubmit={handleSubmit}>
              <div className="mb-4">
                <label htmlFor="admin-password" className="block text-[var(--secondary)] text-xs font-mono mb-2 tracking-widest">
                  PASSWORD
                </label>
                <input
                  id="admin-password"
                  autoComplete="current-password"
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-white font-mono text-sm focus:outline-none focus:border-[var(--accent)] transition-colors"
                  placeholder="Enter admin password"
                  autoFocus
                />
              </div>
              {mfaEnabled&&<div className="mb-4"><label htmlFor="second-factor" className="block text-[var(--secondary)] text-xs mb-2">{recovery?'Recovery code':'Authenticator code'}</label><input id="second-factor" type="text" inputMode={recovery?'text':'numeric'} autoComplete="one-time-code" maxLength={recovery?32:6} value={factor} onChange={e=>setFactor(e.target.value.trim())} className="w-full border rounded px-3 py-2 bg-[var(--background)]" required/><label className="block text-xs mt-3"><input type="checkbox" checked={recovery} onChange={e=>{setRecovery(e.target.checked);setFactor('')}}/> Use a recovery code</label></div>}
              {error && (
                <p role="alert" className="text-red-400 text-xs font-mono mb-4">
                  [ERROR] {error}
                </p>
              )}
              <button
                type="submit"
                disabled={loading || !password}
                className="w-full bg-[var(--accent)] text-black font-bold py-2 rounded text-sm hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? 'Authenticating...' : 'Access Admin'}
              </button>
            </form>
          </div>
          <p className="text-center text-[var(--muted)] text-xs font-mono mt-4">
            Unauthorized access is prohibited.
          </p>
        </div>
      </main>
    </>
  )
}
