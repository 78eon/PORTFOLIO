/** Controlled references shared by both editors. Variants retain their existing
 * layout/classes; validation and save errors remain the parent/API's concern.
 * @param {{value: import('../../lib/content/contracts').Reference[], onChange: (value: import('../../lib/content/contracts').Reference[]) => void, variant?: 'note'|'writeup'}} props
 */
export default function ReferenceEditor({ value, onChange, variant = 'note' }) {
  const note = variant === 'note'
  const input = note
    ? 'w-full bg-[var(--background)] border border-[var(--border)] rounded-lg px-4 py-3 text-white text-sm focus:outline-none focus:border-[var(--accent)]/50 focus:ring-1 focus:ring-[var(--accent)]/20 transition-all placeholder-[var(--muted)]'
    : 'bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-[var(--accent)] transition-colors'
  function update(index, field, next) {
    onChange(value.map((ref, i) => i === index ? { ...ref, [field]: next } : ref))
  }
  const rows = value.map((ref, i) => (
    <div key={i} className={note ? 'flex gap-2 items-center' : 'flex gap-3 items-start'}>
      <input type="text" aria-label="Reference label" value={ref.label}
        onChange={e => update(i, 'label', e.target.value)}
        placeholder={note ? 'Label' : 'Label (e.g. CVE-2024-XXXX)'}
        className={`${input} ${note ? 'flex-1' : 'flex-shrink-0 w-40'}`} />
      <input type="url" aria-label="Reference URL" value={ref.url}
        onChange={e => update(i, 'url', e.target.value)}
        placeholder={note ? 'https://…' : 'https://...'}
        className={`${input} ${note ? 'flex-[2]' : 'flex-1 min-w-0'}`} />
      <button type="button" aria-label="Remove reference"
        onClick={() => onChange(value.filter((_, index) => index !== i))}
        className={note ? 'text-[var(--muted)] hover:text-red-400 text-lg font-mono flex-shrink-0 transition-colors' : 'text-[var(--muted)] hover:text-red-400 text-lg transition-colors mt-1'}>×</button>
    </div>
  ))
  const add = <button type="button" onClick={() => onChange([...value, { label: '', url: '' }])}
    className={`text-[var(--accent)] ${note ? 'text-xs' : 'text-sm'} font-mono hover:underline`}>
    {note ? '+ Add reference' : '+ Add Reference'}
  </button>
  return note ? <div className="space-y-2">{rows}{add}</div>
    : <><div className="space-y-3 mb-4">{rows}</div>{add}</>
}
