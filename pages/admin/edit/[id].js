import { adminRequest } from '@/lib/adminRequest'
import { dateOnly } from '@/lib/date'
import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import WriteupForm from '@/components/WriteupForm'
import db from '@/lib/db'
import { checkAuth } from '@/lib/authGuard'

export async function getServerSideProps({ req, params }) {
  if (!(await checkAuth(req))) return { redirect: { destination: '/login', permanent: false } }
  const { rows } = await db.query('SELECT * FROM writeups WHERE id = $1', [params.id])
  if (!rows.length) return { notFound: true }
  const w = rows[0]
  return {
    props: {
      adminPath: (process.env.ADMIN_PATH || 'admin').trim(),
      writeup: {
        ...w,
        lab_date: dateOnly(w.lab_date),
        created_at: w.created_at.toISOString(),
        updated_at: w.updated_at.toISOString(),
        refs: w.refs || [],
        tools_used: w.tools_used || [],
        tags: w.tags || [],
        screenshots: w.screenshots || [],
        screenshot_urls: w.screenshot_urls || [],
        cvss_score: w.cvss_score ?? '',
        difficulty: w.difficulty || '',
        lab_environment: w.lab_environment || '',
        key_takeaways: w.key_takeaways || '',
      },
    },
  }
}

export default function EditWriteup({ writeup, adminPath }) {
  const router = useRouter()

  async function handleSubmit(data) {
    await adminRequest(`/api/writeups/${writeup.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    router.push(`/${adminPath}`)
  }

  return (
    <>
      <Head><title>Edit: {writeup.title} — Admin</title></Head>
      <div className="admin-surface min-h-screen bg-[var(--background)] text-white">
        <header className="border-b border-[var(--border)] px-6 py-4">
          <Link href={`/${adminPath}`} className="text-[var(--accent)] font-mono text-sm hover:underline">
            ← Back to Dashboard
          </Link>
          <h1 className="text-white text-xl font-bold mt-1">Edit Writeup</h1>
          <p className="text-[var(--muted)] text-xs font-mono mt-0.5">{writeup.title}</p>
        </header>
        <main id="main-content" tabIndex={-1} className="max-w-3xl mx-auto px-6 py-8"><Link href={`/${adminPath}/labs/${writeup.id}/preview`}>Preview saved laboratory / writeup</Link>
          <WriteupForm initialData={writeup} onSubmit={handleSubmit} submitLabel="Save Changes" />
        </main>
      </div>
    </>
  )
}
