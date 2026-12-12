import Head from 'next/head'
import Link from 'next/link'
import PublicFrame from '@/components/layout/PublicFrame'
export default function ServerError(){return <PublicFrame><Head><title>Temporarily unavailable — NEON</title><meta name="robots" content="noindex"/></Head><section className="shell section"><h1>A pause in the investigation.</h1><p className="text-[var(--secondary)] my-6">Something went wrong. Please try again shortly.</p><Link className="button button-outline" href="/">Return to NEON</Link></section></PublicFrame>}
