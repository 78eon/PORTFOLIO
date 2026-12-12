import Head from 'next/head'
import Link from 'next/link'
import NoteForm from '@/components/NoteForm'
import { checkAuth } from '@/lib/authGuard'

export async function getServerSideProps({ req }) {
  if (!(await checkAuth(req))) return { redirect: { destination: '/login', permanent: false } }
  return { props: { adminPath: (process.env.ADMIN_PATH || 'admin').trim() } }
}

export default function NewNote({ adminPath }) {
  return (
    <>
      <Head><title>New Note — Admin</title></Head>
      <div className="admin-surface min-h-screen bg-[var(--background)] text-white">
        <header className="border-b border-[var(--surface-secondary)] px-6 py-4 flex items-center gap-4 bg-[var(--background)]">
          <Link href={`/${adminPath}/notes`} className="text-[var(--muted)] font-mono text-sm hover:text-white transition-colors">← Notes</Link>
          <h1 className="text-white font-bold text-lg">New Note</h1>
        </header>
        <main id="main-content" tabIndex={-1} className="max-w-4xl mx-auto px-6 py-10">
          <NoteForm adminPath={adminPath} />
        </main>
      </div>
    </>
  )
}
