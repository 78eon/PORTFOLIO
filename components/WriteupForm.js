import ClassificationSelector from '@/components/ecosystem/ClassificationSelector'
import LabDetailsEditor from './reports/LabDetailsEditor'
import { adminRequest } from '@/lib/adminRequest'
import ReferenceEditor from './forms/ReferenceEditor'
import { initialWriteup } from '@/lib/content/formModels'
import { WRITEUP_CATEGORIES as CATEGORIES } from '@/lib/content/contracts'
import { useState, useEffect, useRef, useId, cloneElement } from 'react'

import EvidenceWorkspace from './EvidenceWorkspace'
import MarkdownEditor from './MarkdownEditor'
import PublishReview from './PublishReview'

const IMPACT_LEVELS = ['None', 'Low', 'Medium', 'High', 'Critical']
const DIFFICULTY_LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Expert']

function Field({ label, hint, children }) {
  const id = useId()
  const control =
    typeof children?.type === 'string' &&
    ['input', 'select', 'textarea'].includes(children.type)
  return (
    <div className="mb-6">
      <label
        id={`${id}-label`}
        htmlFor={control ? id : undefined}
        className="block text-[var(--secondary)] text-xs font-mono tracking-widest mb-1"
      >
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-[var(--muted)] text-xs mb-2">
          {hint}
        </p>
      )}
      {control ? (
        cloneElement(children, {
          id,
          'aria-describedby': hint ? `${id}-hint` : undefined,
        })
      ) : (
        <div role="group" aria-labelledby={`${id}-label`}>
          {children}
        </div>
      )}
    </div>
  )
}

const inputCls =
  'w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-[var(--accent)] transition-colors'
const selectCls = `${inputCls} cursor-pointer`

function impactColor(level) {
  const map = {
    None: 'var(--muted)',
    Low: '#3b82f6',
    Medium: '#f59e0b',
    High: '#f97316',
    Critical: '#ef4444',
  }
  return map[level] || 'var(--muted)'
}

export default function WriteupForm({
  initialData,
  onSubmit,
  submitLabel = 'Save Writeup',
}) {
  const [form, setForm] = useState(() => initialWriteup(initialData))

  const [toolInput, setToolInput] = useState('')
  const [tagInput, setTagInput] = useState('')
  const [availableTags, setAvailableTags] = useState([])
  const [tagDropdown, setTagDropdown] = useState(false)
  const tagRef = useRef(null)
  const [evidenceBusy, setEvidenceBusy] = useState(false)
  const [reviewed, setReviewed] = useState(false)
  const [sensitiveReviewed, setSensitiveReviewed] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    adminRequest('/api/tags')
      .then((rows) => setAvailableTags(
        Array.isArray(rows) ? rows.filter(row => typeof row?.name === 'string') : [],
      ))
      .catch(() => {})
  }, [])

  useEffect(() => {
    function onClick(e) {
      if (tagRef.current && !tagRef.current.contains(e.target))
        setTagDropdown(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  function set(field, value) {
    setForm((f) => ({ ...f, [field]: value }))
  }

  // Tools
  function addTool(e) {
    if (e.key === 'Enter' && toolInput.trim()) {
      e.preventDefault()
      if (!form.tools_used.includes(toolInput.trim())) {
        set('tools_used', [...form.tools_used, toolInput.trim()])
      }
      setToolInput('')
    }
  }
  function removeTool(tool) {
    set(
      'tools_used',
      form.tools_used.filter((t) => t !== tool),
    )
  }

  // Tags
  const filteredTags = availableTags.filter(
    (t) =>
      t.name.toLowerCase().includes(tagInput.toLowerCase()) &&
      !form.tags.includes(t.name),
  )
  function selectTag(name) {
    if (!form.tags.includes(name)) set('tags', [...form.tags, name])
    setTagInput('')
    setTagDropdown(false)
  }
  function addTagFromInput(e) {
    if (e.key === 'Enter' && tagInput.trim()) {
      e.preventDefault()
      selectTag(tagInput.trim())
    }
    if (e.key === 'Escape') setTagDropdown(false)
  }
  function removeTag(tag) {
    set(
      'tags',
      form.tags.filter((t) => t !== tag),
    )
  }

  // Screenshots
  function removeScreenshot(idx) {
    set(
      'screenshots',
      form.screenshots.filter((_, i) => i !== idx),
    )
  }
  function updateScreenshotDesc(idx, description) {
    set(
      'screenshots',
      form.screenshots.map((s, i) => (i === idx ? { ...s, description } : s)),
    )
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (evidenceBusy) return
    if (
      form.published &&
      (!reviewed ||
        !window.confirm(
          'Publish this reviewed report and its public evidence?',
        ))
    ) {
      setError('Complete the publication review before publishing.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const payload = {
        ...form,
        security_reviewed: reviewed,
        sensitive_details_reviewed: sensitiveReviewed,
        cvss_score: form.cvss_score === '' ? null : parseFloat(form.cvss_score),
      }
      if (new TextEncoder().encode(JSON.stringify(payload)).length > 950000)
        throw new Error(
          'Report metadata exceeds the 1 MB save limit. Shorten the text or split it into reports; upload evidence through the library.',
        )
      await onSubmit(payload)
    } catch (err) {
      setError(err.message || 'Something went wrong')
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <EvidenceWorkspace
        ids={form.evidence_ids}
        onIdsChange={(ids) => set('evidence_ids', ids)}
        markdown={form.report_markdown}
        onMarkdownChange={(text) => set('report_markdown', text)}
        onBusyChange={setEvidenceBusy}
        onImport={(data) => {
          const { report, ...metadata } = data
          setForm((f) => ({
            ...f,
            ...metadata,
            report_markdown: report,
            published: false,
          }))
          setReviewed(false)
          setSensitiveReviewed(false)
        }}
        onScreenshot={(shot) =>
          setForm((f) => ({
            ...f,
            screenshots: f.screenshots.some((s) => s.url === shot.url)
              ? f.screenshots
              : [...f.screenshots, shot],
          }))
        }
      />
      <section className="evidence-report-editor">
        <h2>
          <label htmlFor="writeup-report">Markdown research report</label>
        </h2>
        <p className="evidence-help">
          Write a complete report here, or keep using the structured technical
          sections below. Evidence images can be inserted from the library.
        </p>
        <MarkdownEditor
          id="writeup-report"
          value={form.report_markdown}
          onChange={(text) => set('report_markdown', text)}
          rows={16}
        />
      </section>
      {/* Section 1 — Metadata */}
      <div className="border border-[var(--border)] bg-[var(--surface)] rounded-lg p-6 mb-6">
        <h2 className="text-[var(--accent)] font-mono text-xs tracking-widest mb-4">
          {'// METADATA'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <Field label="TITLE *">
              <input
                type="text"
                value={form.title}
                onChange={(e) => set('title', e.target.value)}
                className={inputCls}
                placeholder="e.g. CVE-2024-XXXX — Zero-Day in Apache HTTP Server"
                required
              />
            </Field>
          </div>
          <Field label="LAB DATE *">
            <input
              type="date"
              value={form.lab_date}
              onChange={(e) => set('lab_date', e.target.value)}
              className={inputCls}
              required
            />
          </Field>
          <Field label="CATEGORY *">
            <select
              value={form.category}
              onChange={(e) => set('category', e.target.value)}
              className={selectCls}
            >
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="DIFFICULTY">
            <select
              value={form.difficulty}
              onChange={(e) => set('difficulty', e.target.value)}
              className={selectCls}
            >
              <option value="">— Select —</option>
              {DIFFICULTY_LEVELS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </Field>
          <Field
            label="LAB ENVIRONMENT"
            hint="e.g. TryHackMe, HackTheBox, DVWA, local VM"
          >
            <input
              type="text"
              value={form.lab_environment}
              onChange={(e) => set('lab_environment', e.target.value)}
              className={inputCls}
              placeholder="TryHackMe — Room name"
            />
          </Field>
        </div>

        {/* Tags */}
        <Field
          label="TAGS"
          hint="Type to search or create tags, press Enter to add"
        >
          <div ref={tagRef} className="relative">
            <input
              type="text"
              value={tagInput}
              onChange={(e) => {
                setTagInput(e.target.value)
                setTagDropdown(true)
              }}
              onFocus={() => setTagDropdown(true)}
              onKeyDown={addTagFromInput}
              className={inputCls}
              placeholder="e.g. OWASP, SQLi, XSS, Privilege Escalation..."
            />
            {tagDropdown && (filteredTags.length > 0 || tagInput.trim()) && (
              <div className="absolute z-10 top-full left-0 right-0 mt-1 bg-[var(--surface)] border border-[var(--border)] rounded shadow-xl max-h-48 overflow-auto">
                {filteredTags.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectTag(t.name)}
                    className="w-full text-left px-3 py-2 text-sm hover:bg-[var(--border)] flex items-center gap-2"
                  >
                    <span
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ background: t.color }}
                    />
                    <span className="text-white">{t.name}</span>
                  </button>
                ))}
                {tagInput.trim() &&
                  !availableTags.some(
                    (t) =>
                      t.name.toLowerCase() === tagInput.trim().toLowerCase(),
                  ) && (
                    <button
                      type="button"
                      onClick={() => selectTag(tagInput.trim())}
                      className="w-full text-left px-3 py-2 text-sm text-[var(--accent)] hover:bg-[var(--border)]"
                    >
                      + Create &ldquo;{tagInput.trim()}&rdquo;
                    </button>
                  )}
              </div>
            )}
          </div>
          {form.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3">
              {form.tags.map((tag) => {
                const meta = availableTags.find((t) => t.name === tag)
                return (
                  <span
                    key={tag}
                    className="flex items-center gap-1 bg-[var(--border)] border border-[var(--border)] text-xs font-mono px-3 py-1 rounded-full"
                    style={{ color: meta?.color || 'var(--accent)' }}
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => removeTag(tag)}
                      className="text-[var(--muted)] hover:text-red-400 ml-1"
                    >
                      ×
                    </button>
                  </span>
                )
              })}
            </div>
          )}
        </Field>

        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={form.published}
            onChange={(e) => set('published', e.target.checked)}
            className="w-4 h-4 accent-[var(--accent)]"
          />
          <span className="text-[var(--secondary)] text-sm">
            Published (visible on public site)
          </span>
        </label>
      </div>

      {/* Section 2 — Vulnerability Details */}
      <div className="border border-[var(--border)] bg-[var(--surface)] rounded-lg p-6 mb-6">
        <h2 className="text-[var(--accent)] font-mono text-xs tracking-widest mb-4">
          {'// VULNERABILITY DETAILS'}
        </h2>
        <Field
          label="OVERVIEW *"
          hint="Brief description of what this vulnerability is"
        >
          <textarea
            rows={4}
            value={form.overview}
            onChange={(e) => set('overview', e.target.value)}
            className={inputCls}
            placeholder="Describe the vulnerability — what it is, where it exists, and why it matters."
            required
          />
        </Field>

        <div className="mb-6">
          <label className="block text-[var(--secondary)] text-xs font-mono tracking-widest mb-3">
            IMPACT ASSESSMENT
          </label>
          <div className="grid grid-cols-3 gap-4">
            {[
              ['impact_confidentiality', 'Confidentiality'],
              ['impact_integrity', 'Integrity'],
              ['impact_availability', 'Availability'],
            ].map(([field, label]) => (
              <div key={field}>
                <p className="text-[var(--muted)] text-xs mb-1">{label}</p>
                <select
                  aria-label={field.replaceAll('_', ' ')}
                  value={form[field]}
                  onChange={(e) => set(field, e.target.value)}
                  className={selectCls}
                  style={{
                    borderColor:
                      form[field] !== 'None'
                        ? impactColor(form[field])
                        : undefined,
                  }}
                >
                  {IMPACT_LEVELS.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <Field label="CVSS SCORE" hint="Base score 0.0–10.0">
            <input
              type="number"
              min="0"
              max="10"
              step="0.1"
              value={form.cvss_score}
              onChange={(e) => set('cvss_score', e.target.value)}
              className={inputCls}
              placeholder="e.g. 9.8"
            />
          </Field>
        </div>

        <Field
          label="ATTACK VECTOR / ENTRY POINT *"
          hint="How was the vulnerability accessed or triggered?"
        >
          <textarea
            rows={3}
            required={!form.lab_details?.format}
            value={form.attack_vector}
            onChange={(e) => set('attack_vector', e.target.value)}
            className={inputCls}
            placeholder="Only where applicable to this authorised exercise"
          />
        </Field>
      </div>

      <LabDetailsEditor value={form.lab_details} onChange={value=>set('lab_details',value)}/>
      {/* Section 3 — Lab Walkthrough */}
      <div className="border border-[var(--border)] bg-[var(--surface)] rounded-lg p-6 mb-6">
        <h2 className="text-[var(--accent)] font-mono text-xs tracking-widest mb-4">
          {'// LAB WALKTHROUGH'}
        </h2>
        <Field
          label="EXPLOITATION WALKTHROUGH *"
          hint="Step-by-step: what did you do, what happened, what was the result?"
        >
          <textarea
            rows={10}
            value={form.exploitation_walkthrough}
            onChange={(e) => set('exploitation_walkthrough', e.target.value)}
            className={`${inputCls} font-mono text-xs`}
            placeholder={`Step 1: Discovered the endpoint using Nmap scan...\nStep 2: Sent a crafted payload...\nStep 3: Received a reverse shell...`}
            required
          />
        </Field>
        <Field
          label="REMEDIATION / DEFENSIVE RECOMMENDATIONS"
          hint="State whether remediation was recommended, implemented or retested."
        >
          <textarea
            rows={6}
            required={!form.lab_details?.format}
            value={form.mitigation}
            onChange={(e) => set('mitigation', e.target.value)}
            className={inputCls}
            placeholder="Distinguish recommendations from changes actually implemented"
          />
        </Field>
        <Field
          label="KEY TAKEAWAYS"
          hint="What did you learn? What would you do differently?"
        >
          <textarea
            rows={4}
            value={form.key_takeaways}
            onChange={(e) => set('key_takeaways', e.target.value)}
            className={inputCls}
            placeholder="Always validate input server-side. Never trust user-supplied filenames..."
          />
        </Field>
      </div>

      {/* Section 4 — Tools & Evidence */}
      <div className="border border-[var(--border)] bg-[var(--surface)] rounded-lg p-6 mb-6">
        <h2 className="text-[var(--accent)] font-mono text-xs tracking-widest mb-4">
          {'// TOOLS & EVIDENCE'}
        </h2>

        <Field
          label="TOOLS USED"
          hint="Type a tool name and press Enter to add"
        >
          <input
            type="text"
            value={toolInput}
            onChange={(e) => setToolInput(e.target.value)}
            onKeyDown={addTool}
            className={inputCls}
            placeholder="e.g. Burp Suite, Nmap, Metasploit, Wireshark..."
          />
          {form.tools_used.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3">
              {form.tools_used.map((tool) => (
                <span
                  key={tool}
                  className="flex items-center gap-1 bg-[var(--border)] border border-[var(--border)] text-[var(--foreground)] text-xs font-mono px-3 py-1 rounded-full"
                >
                  {tool}
                  <button
                    type="button"
                    onClick={() => removeTool(tool)}
                    className="text-[var(--muted)] hover:text-red-400 ml-1"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </Field>

        <Field
          label="SCREENSHOTS / EVIDENCE"
          hint="Upload screenshots — add a description to each one after uploading"
        >
          {form.screenshots.length > 0 && (
            <div className="mt-4 space-y-4">
              {form.screenshots.map((shot, idx) => (
                <div
                  key={idx}
                  className="border border-[var(--border)] rounded-lg overflow-hidden"
                >
                  <div className="relative group">
                    <img
                      src={shot.url}
                      alt={shot.description || `Screenshot ${idx + 1}`}
                      className="w-full max-h-48 object-cover"
                    />
                    <button
                      type="button"
                      aria-label="Remove screenshot from report"
                      onClick={() => removeScreenshot(idx)}
                      className="absolute top-2 right-2 bg-black/80 text-red-400 rounded-full w-6 h-6 text-sm flex items-center justify-center transition-opacity"
                    >
                      ×
                    </button>
                  </div>
                  <div className="p-2 bg-[var(--surface)]">
                    <input
                      type="text"
                      aria-label="Screenshot description"
                      value={shot.description}
                      onChange={(e) =>
                        updateScreenshotDesc(idx, e.target.value)
                      }
                      className="w-full bg-transparent border-0 border-b border-[var(--border)] text-[var(--secondary)] text-xs py-1 focus:outline-none focus:border-[var(--accent)] transition-colors"
                      placeholder={`Description for screenshot ${idx + 1} (optional)`}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Field>
      </div>

      {/* Section 5 — References */}
      <div className="border border-[var(--border)] bg-[var(--surface)] rounded-lg p-6 mb-6">
        <h2 className="text-[var(--accent)] font-mono text-xs tracking-widest mb-4">
          {'// REFERENCES'}
        </h2>
        <ReferenceEditor variant="writeup" value={form.refs} onChange={refs => set('refs', refs)} />
      </div>

      {error && (
        <div role="alert" className="bg-red-900/20 border border-red-500/30 rounded p-3 mb-4">
          <p className="text-red-400 text-sm font-mono">[ERROR] {error}</p>
        </div>
      )}

      <ClassificationSelector value={form.ecosystem_ids||[]} onChange={value=>set('ecosystem_ids',value)}/>
      <PublishReview
        published={form.published}
        reviewed={reviewed}
        onReviewed={setReviewed}
        sensitiveReviewed={sensitiveReviewed}
        onSensitiveReviewed={setSensitiveReviewed}
      />
      <button
        type="submit"
        disabled={submitting || evidenceBusy}
        className="w-full bg-[var(--accent)] text-black font-bold py-3 rounded text-sm hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        {submitting ? 'Saving…' : form.published ? submitLabel : 'Save draft'}
      </button>
    </form>
  )
}
