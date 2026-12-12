import { useState } from 'react'
import { adminRequest } from '@/lib/adminRequest'
import Head from 'next/head'
import Link from 'next/link'
import db from '@/lib/db'
import { checkAuth } from '@/lib/authGuard'

export async function getServerSideProps({ req, res }) {
  res.setHeader('Cache-Control','private, no-store')
  const adminPath = (process.env.ADMIN_PATH || 'admin').trim()
  if (!(await checkAuth(req))) {
    return { redirect: { destination: `/login?from=/${adminPath}/messages`, permanent: false } }
  }
  let rows
  try { ({rows}=await db.query('SELECT id,created_at,name,email,message,read FROM contacts ORDER BY created_at DESC')) }
  catch { res.statusCode=503; return {props:{adminPath,messages:[],unavailable:true}} }
  return {
    props: {
      adminPath,
      messages: rows.map(r => ({ ...r, created_at: r.created_at.toISOString() })),
    },
  }
}

export default function Messages({ messages: initialMessages, adminPath, unavailable=false }) {
  const [messages,setMessages]=useState(initialMessages)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  async function update(msg, remove=false) {
    if(remove && !window.confirm('Permanently delete this contact message?')) return
    setBusy(true);setError('')
    try {
      await adminRequest(`/api/admin/messages/${msg.id}`,remove?{method:'DELETE'}:{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({read:!msg.read})})
      setMessages(rows=>remove?rows.filter(row=>row.id!==msg.id):rows.map(row=>row.id===msg.id?{...row,read:!msg.read}:row))
    }catch(error){setError(error.message)}finally{setBusy(false)}
  }
  const unread = messages.filter(m => !m.read).length

  return (
    <>
      <Head><title>Messages — Admin</title></Head>
      <div className="admin-surface min-h-screen bg-[var(--background)] text-white">
        <header className="border-b border-[var(--border)] px-6 py-4">
          <Link href={`/${adminPath}`} className="text-[var(--accent)] font-mono text-sm hover:underline">
            ← Back to Dashboard
          </Link>
          <div className="flex items-center gap-3 mt-1">
            <h1 className="text-white text-xl font-bold">Messages</h1>
            {unread > 0 && (
              <span className="bg-[var(--accent)] text-black text-xs font-bold px-2 py-0.5 rounded-full">{unread} new</span>
            )}
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="max-w-4xl mx-auto px-6 py-8">
          {unavailable && <p role="alert">Messages are temporarily unavailable. Please retry.</p>}
          {error && <p role="alert">{error}</p>}
          {unavailable ? null : messages.length === 0 ? (
            <div className="text-center py-20">
              <p className="text-[var(--muted)] font-mono text-sm">No messages yet.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map(msg => (
                <div key={msg.id} className={`border rounded-lg p-5 ${msg.read ? 'border-[var(--border)] bg-[#0c0c0c]' : 'border-[var(--accent)]/20 bg-[var(--surface)]'}`}>
                  <div className="message-heading flex items-start justify-between mb-3">
                    <div>
                      <span className="text-white font-semibold text-sm">{msg.name}</span>
                      <a href={`mailto:${msg.email}`} className="text-[var(--accent)] text-xs font-mono ml-2 hover:underline">{msg.email}</a>
                    </div>
                    <div className="flex items-center gap-3">
                      {!msg.read && <span className="text-[var(--accent)] text-xs font-mono">● new</span>}
                      <time dateTime={msg.created_at} className="text-[var(--muted)] text-xs font-mono">{new Date(msg.created_at).toLocaleString('en-US', { timeZone: 'UTC', dateStyle: 'medium', timeStyle: 'short' })} UTC</time>
                    </div>
                  </div>
                  <p className="text-[var(--secondary)] text-sm leading-relaxed whitespace-pre-wrap">{msg.message}</p>
                  <div className="mt-3 flex flex-wrap gap-4">
                    <button disabled={busy} onClick={()=>update(msg)} className="text-xs underline">Mark {msg.read ? 'unread' : 'read'}</button>
                    <button disabled={busy} onClick={()=>update(msg,true)} className="text-xs underline">Delete message</button>
                    <a href={`mailto:${msg.email}?subject=Re: your message`} className="text-[var(--accent)] text-xs font-mono hover:underline">Reply via email →</a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </>
  )
}
