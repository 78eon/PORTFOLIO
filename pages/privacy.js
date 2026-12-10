import SiteHeader from '@/components/layout/SiteHeader'
import SiteFooter from '@/components/layout/SiteFooter'
import Head from 'next/head'
import Link from 'next/link'

export default function Privacy() {
  const updated = '2026-12-10'

  return (
    <>
      <Head>
        <title>Privacy Policy — Security Research Portfolio</title>
      </Head>

      <div className="reading-surface min-h-screen bg-[var(--background)] text-white">
        <SiteHeader />

        <main id="main-content" tabIndex={-1} className="max-w-3xl mx-auto px-6 py-12">
          <div className="mb-10">
            <p className="text-[var(--accent)] font-mono text-xs tracking-widest mb-2">{'// LEGAL'}</p>
            <h1 className="text-white text-3xl font-bold mb-2">Privacy Policy</h1>
            <p className="text-[var(--muted)] text-xs font-mono">Last updated: {updated}</p>
          </div>

          <div className="space-y-10 text-[var(--secondary)] leading-relaxed">
            <section>
              <h2 className="text-white text-lg font-semibold mb-3">1. Who We Are</h2>
              <p>
                This is a personal portfolio website operated by a cybersecurity student (NEON). This Privacy Policy explains how personal data is collected and processed when you use this site.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg font-semibold mb-3">2. Data We Collect</h2>
              <p className="mb-3">The contact form collects the following information:</p>
              <ul className="list-disc pl-6 space-y-2">
                <li><strong className="text-white">Name</strong> — to address you in a reply</li>
                <li><strong className="text-white">Email address</strong> — to send you a reply</li>
                <li><strong className="text-white">Message content</strong> — the message you wrote</li>
              </ul>
              <p className="mt-3">The application also processes administrator session records and temporary abuse-prevention identifiers. Hosting and media providers may process connection metadata; their settings and retention require separate review.</p>
            </section>

            <section>
              <h2 className="text-white text-lg font-semibold mb-3">3. How We Use Your Data</h2>
              <ul className="list-disc pl-6 space-y-2">
                <li>To read and respond to your message</li>
                <li>The website uses database, hosting and media services to provide its functionality</li>
                <li>We do not use your email for marketing</li>
              </ul>
            </section>

            <section>
              <h2 className="text-white text-lg font-semibold mb-3">4. Policy Information</h2>
              <p>
                The owner must confirm the applicable legal basis, controller identity, privacy contact and request-handling procedure. This technical notice does not claim regulatory certification.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg font-semibold mb-3">5. Data Storage & Security</h2>
              <p>
                Contact messages are stored in PostgreSQL for administrator review. Authentication restricts message management. The application integrates with Vercel hosting and Cloudinary media storage; actual provider regions, backup policies and account settings have not been verified by local development tests.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg font-semibold mb-3">6. Cookies</h2>
              <p className="mb-3">This site uses one functional cookie:</p>
              <div className="border border-[var(--border)] rounded-lg overflow-hidden">
                <table tabIndex={0} aria-label="Cookies and local storage" className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--surface)]">
                      <th className="text-left text-[var(--muted)] text-xs font-mono px-4 py-3">Name</th>
                      <th className="text-left text-[var(--muted)] text-xs font-mono px-4 py-3">Purpose</th>
                      <th className="text-left text-[var(--muted)] text-xs font-mono px-4 py-3">Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-[var(--border)]">
                      <td className="px-4 py-3 font-mono text-[var(--foreground)] text-xs">admin_session</td>
                      <td className="px-4 py-3 text-[var(--secondary)] text-xs">Admin authentication only — not set for regular visitors</td>
                      <td className="px-4 py-3 text-[var(--secondary)] text-xs">1 day</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-mono text-[var(--foreground)] text-xs">cookie_consent</td>
                      <td className="px-4 py-3 text-[var(--secondary)] text-xs">Remembers your cookie consent choice</td>
                      <td className="px-4 py-3 text-[var(--secondary)] text-xs">Persistent (localStorage)</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section>
              <h2 className="text-white text-lg font-semibold mb-3">7. Your Rights (GDPR)</h2>
              <p>The administrator can delete individual contact messages. The owner must publish a confirmed privacy contact and a process for access, correction and deletion requests. Rights and procedures depend on the applicable law; submitting another message is not a verified identity-checking process.</p>
            </section>

            <section>
              <h2 className="text-white text-lg font-semibold mb-3">8. Data Retention</h2>
              <p>
                Contact messages remain stored until manually deleted or removed by an explicitly enabled retention task. Development supports a configurable 90-day proposal, but this is not a verified production retention schedule. Backup and provider-log retention are separate and require owner confirmation.
              </p>
            </section>

            <section>
              <h2 className="text-white text-lg font-semibold mb-3">9. Changes to This Policy</h2>
              <p>
                We may update this policy. The &ldquo;Last updated&rdquo; date at the top will reflect any changes. Material policy commitments require owner review before publication.
              </p>
            </section>
          </div>
        </main>

        <SiteFooter />
      </div>
    </>
  )
}
