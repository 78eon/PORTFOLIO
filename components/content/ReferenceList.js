import { safeLink } from '@/lib/evidence/policy'

/** Approved public references; URL policy remains shared with rendering/API. */
export default function ReferenceList({ references }) {
  return (
    <ul className="space-y-2">
      {references.map((ref, i) => (
        <li key={i}>
          <a href={safeLink(ref.url)} target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-3 text-[var(--muted)] hover:text-[var(--accent)] transition-colors text-sm font-mono group py-1">
            <span className="text-[var(--accent)] group-hover:translate-x-0.5 transition-transform">→</span>
            <span className="group-hover:underline underline-offset-2">{ref.label || ref.url}</span>
          </a>
        </li>
      ))}
    </ul>
  )
}
