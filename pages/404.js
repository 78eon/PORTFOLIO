import Head from 'next/head'
import Link from 'next/link'
import PublicFrame from '@/components/layout/PublicFrame'
export default function NotFound(){return <PublicFrame><Head><title>Page not found — NEON</title><meta name="robots" content="noindex"/></Head><section className="shell section"><h1>Outside the boundary.</h1><p className="text-[var(--secondary)] my-6">This page is unavailable, has moved, or is not published.</p><Link className="button button-primary" href="/labs">Explore published labs</Link></section></PublicFrame>}
