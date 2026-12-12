import { useEffect, useRef, useState, useId } from 'react'
import {
  evidenceRequest,
  uploadEvidence,
  readPackage,
} from '@/lib/evidence/client'
import { LIMITS, scanSensitive } from '@/lib/evidence/policy'
import {
  renderMarkdown,
  brokenReferences,
  replaceEvidenceReferences,
} from '@/lib/md'
import ImageLightbox from './ImageLightbox'

function useRevealedPanel(value, panel, trigger, fallback) {
  useEffect(() => {
    if (!value) return
    const previous = trigger.current
    const fallbackElement = fallback.current
    panel.current?.focus({ preventScroll: true })
    panel.current?.scrollIntoView({ block: 'center', behavior: 'instant' })
    return () => {
      if (previous?.isConnected) previous.focus()
      else if (fallbackElement?.isConnected)
        fallbackElement.querySelector('summary')?.focus()
    }
  }, [value, panel, trigger, fallback])
}

export default function EvidenceWorkspace({
  ids = [],
  onIdsChange,
  markdown = '',
  onMarkdownChange,
  onImport,
  onScreenshot,
  onBusyChange,
}) {
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [nextOffset, setNextOffset] = useState(null),
    [moreLoading, setMoreLoading] = useState(false)
  const [library, setLibrary] = useState([]),
    [jobs, setJobs] = useState([]),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [pending, setPending] = useState(null),
    [processing, setProcessing] = useState(false),
    [loading, setLoading] = useState(true),
    [review, setReview] = useState(null),
    [reviewed, setReviewed] = useState(false),
    [preview, setPreview] = useState(null)
  const reviewPanel = useRef(null),
    reviewTrigger = useRef(null),
    privatePanel = useRef(null),
    privateTrigger = useRef(null),
    libraryPanel = useRef(null)
  useRevealedPanel(review, reviewPanel, reviewTrigger, libraryPanel)
  useRevealedPanel(preview, privatePanel, privateTrigger, libraryPanel)
  const previews = useRef(new Map())
  const controllers = useRef(new Map()),
    tickets = useRef(new Map()),
    mounted = useRef(true),
    importController = useRef(null),
    actionController = useRef(null)
  const idsRef = useRef(ids)
  useEffect(() => {
    idsRef.current = ids
  }, [ids])
  const callbacks = useRef({ onIdsChange, onBusyChange })
  useEffect(() => {
    callbacks.current = { onIdsChange, onBusyChange }
  }, [onIdsChange, onBusyChange])
  const fileId = useId(),
    zipId = useId(),
    directoryId = useId(),
    mdId = useId()
  const busy =
    Boolean(processing) ||
    jobs.some((j) => ['uploading', 'queued'].includes(j.status))
  useEffect(() => {
    callbacks.current.onBusyChange?.(busy)
  }, [busy])
  useEffect(() => {
    const activeControllers = controllers.current
    const activePreviews = previews.current
    mounted.current = true
    const controller = new AbortController()
    evidenceRequest('?ids=' + idsRef.current.join(','), null, {
      signal: controller.signal,
    })
      .then((data) => {
        setLibrary(data.assets)
        setNextOffset(data.nextOffset)
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setError(e.message)
      })
      .finally(() => {
        if (mounted.current) setLoading(false)
      })
    return () => {
      mounted.current = false
      controller.abort()
      activeControllers.forEach((c) => c.abort())
      activePreviews.forEach((url) => URL.revokeObjectURL(url))
      importController.current?.abort()
      actionController.current?.abort()
      callbacks.current.onBusyChange?.(false)
    }
  }, [])
  async function loadMore() {
    setMoreLoading(true)
    try {
      const data = await evidenceRequest('?offset=' + nextOffset)
      if (mounted.current) {
        setLibrary((list) => [
          ...new Map([...list, ...data.assets].map((a) => [a.id, a])).values(),
        ])
        setNextOffset(data.nextOffset)
      }
    } catch (e) {
      if (mounted.current) setError(e.message)
    } finally {
      if (mounted.current) setMoreLoading(false)
    }
  }
  function attach(asset) {
    if (!idsRef.current.includes(asset.id)) {
      if (idsRef.current.length >= LIMITS.files) {
        setError('A report can select at most 64 evidence assets.')
        return
      }
      const next = [...idsRef.current, asset.id]
      idsRef.current = next
      callbacks.current.onIdsChange(next)
    }
  }
  async function run(job) {
    const controller = new AbortController()
    controllers.current.set(job.id, controller)
    const update = (patch) => {
      if (mounted.current)
        setJobs((list) =>
          list.map((j) => (j.id === job.id ? { ...j, ...patch } : j)),
        )
    }
    update({ status: 'uploading', error: '', progress: 0 })
    try {
      const asset = await uploadEvidence(job.file, {
        signal: controller.signal,
        path: job.path,
        caption: job.caption,
        ticket: tickets.current.get(job.id),
        onTicket: (ticket) => {
          if (ticket) tickets.current.set(job.id, ticket)
          else tickets.current.delete(job.id)
        },
        onPreview: (file) => {
          if (!mounted.current) return
          const old = previews.current.get(job.id)
          if (old) URL.revokeObjectURL(old)
          const url = URL.createObjectURL(file)
          previews.current.set(job.id, url)
          update({ preview: url })
        },
        onProgress: (progress) => update({ progress }),
      })
      if (!mounted.current) return
      setLibrary((list) => [asset, ...list.filter((a) => a.id !== asset.id)])
      attach(asset)
      setLibraryOpen(true)
      const previewUrl = previews.current.get(job.id)
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
        previews.current.delete(job.id)
      }
      update({ status: 'done', progress: 100, file: undefined, preview: null })
      setNotice(
        'Original verified and stored privately. Review a sanitised image separately before making it public.',
      )
    } catch (e) {
      if (e.message.includes('expired')) tickets.current.delete(job.id)
      update({
        status: e.name === 'AbortError' ? 'cancelled' : 'failed',
        error:
          e.name === 'AbortError'
            ? 'Upload cancelled. You can retry.'
            : e.message,
      })
    } finally {
      controllers.current.delete(job.id)
    }
  }
  async function addFiles(files, imported = false) {
    const list = Array.from(files)
    if (list.length + idsRef.current.length > LIMITS.files) {
      setError('Select no more than 64 evidence files per report.')
      return
    }
    const queue = list.map((item) => ({
      id: crypto.randomUUID(),
      name: imported ? item.path.split('/').pop() : item.name,
      file: imported
        ? new File([item.bytes], item.path.split('/').pop(), {
            type: item.mime,
          })
        : item,
      path: imported ? item.path : `evidence/${item.name}`,
      caption: imported ? item.caption : '',
      status: 'queued',
      progress: 0,
    }))
    setJobs((old) => [...old, ...queue])
    setError('')
    // Serial transfer bounds memory and avoids exhausting provider connections.
    for (const job of queue) {
      if (!mounted.current) break
      await run(job)
    }
  }
  async function importFiles(event, kind) {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!files.length) return
    const controller = new AbortController()
    importController.current = controller
    setProcessing('import')
    setError('')
    try {
      if (kind === 'md') {
        if (!/\.md$/i.test(files[0].name))
          throw new Error('Choose a Markdown .md file.')
        if (files[0].size > LIMITS.markdown)
          throw new Error('Markdown exceeds 400 KiB')
        const report = new TextDecoder('utf-8', { fatal: true }).decode(
          await files[0].arrayBuffer(),
        )
        if (!controller.signal.aborted)
          setPending({
            report,
            metadata: {},
            assets: [],
            warnings: ['Review imported Markdown before saving.'],
          })
      } else {
        const result = await readPackage(
          kind === 'directory' ? files : files[0],
          kind === 'directory',
          controller.signal,
        )
        if (mounted.current) setPending(result)
      }
    } catch (e) {
      if (mounted.current)
        setError(e.name === 'AbortError' ? 'Import cancelled.' : e.message)
    } finally {
      if (mounted.current) setProcessing(false)
    }
  }
  async function applyImport() {
    const data = pending
    setPending(null)
    onImport({ ...data.metadata, report: data.report, published: false })
    setNotice(
      'Imported as an unpublished draft. Review the text, metadata and evidence before publishing.',
    )
    await addFiles(data.assets, true)
  }
  async function openOriginal(asset, trigger) {
    privateTrigger.current = trigger
    setError('')
    try {
      const { url } = await evidenceRequest('/' + asset.id)
      if (asset.resource_type === 'image')
        setPreview({ url, description: asset.caption || asset.filename })
      else {
        const link = document.createElement('a')
        link.href = url
        link.rel = 'noreferrer'
        link.download = asset.filename
        link.click()
      }
    } catch (e) {
      setError(e.message)
    }
  }
  async function publishImage() {
    if (!reviewed) return
    const controller = new AbortController()
    actionController.current = controller
    setProcessing('public')
    setError('')
    try {
      const asset = await evidenceRequest(
        '/' + review.id,
        { caption: review.caption, reviewed: true },
        { signal: controller.signal },
      )
      if (!mounted.current) return
      setLibrary((list) => list.map((a) => (a.id === asset.id ? asset : a)))
      attach(asset)
      onScreenshot?.({ url: asset.public_url, description: asset.caption })
      const mapping = Object.fromEntries(
        [...library.filter((a) => a.public_url), asset].map((a) => [
          a.metadata.source_path || `evidence/${a.filename}`,
          a,
        ]),
      )
      onMarkdownChange(replaceEvidenceReferences(markdown, mapping))
      setReview(null)
      setNotice(
        'Public PNG copy created. The original remains authenticated and private.',
      )
    } catch (e) {
      if (mounted.current) setError(e.message)
    } finally {
      if (mounted.current) setProcessing(false)
    }
  }
  const warnings = brokenReferences(markdown)
  const sensitivity = scanSensitive(markdown)
  return (
    <section
      className="evidence-workspace"
      aria-label="Evidence and report imports"
    >
      <header>
        <h2>Evidence & report imports</h2>
        <p>
          Keep originals private. Import a report, review its evidence, then
          choose what is safe to publish.
        </p>
      </header>
      <div className="evidence-import-actions">
        <label className="button button-outline" htmlFor={mdId}>
          Upload Markdown
          <input
            id={mdId}
            type="file"
            accept=".md,text/markdown"
            disabled={busy}
            onChange={(e) => importFiles(e, 'md')}
          />
        </label>
        <label className="button button-outline" htmlFor={zipId}>
          Import ZIP
          <input
            id={zipId}
            type="file"
            accept=".zip,application/zip"
            disabled={busy}
            onChange={(e) => importFiles(e, 'zip')}
          />
        </label>
        <label className="button button-outline" htmlFor={directoryId}>
          Import directory
          <input
            id={directoryId}
            type="file"
            webkitdirectory=""
            multiple
            disabled={busy}
            onChange={(e) => importFiles(e, 'directory')}
          />
        </label>
      </div>
      <p className="evidence-help">
        ZIP: 40 MiB maximum · 64 files · 80 MiB expanded · 10 MiB per asset.
        Include report.md, optional manifest.json and evidence/. Packages are
        processed locally, never sent to a function.
      </p>
      {processing && (
        <p role="status">
          {processing === 'public'
            ? 'Creating public copy…'
            : 'Processing evidence…'}{' '}
          {processing === 'import' && (
            <button
              type="button"
              onClick={() => importController.current?.abort()}
            >
              Cancel import
            </button>
          )}
        </p>
      )}
      {pending && (
        <div className="evidence-import-preview">
          <h3>Review import</h3>
          <p>
            {pending.assets.length} assets. Nothing is published. Applying this
            import replaces the report text and supplied metadata.
          </p>
          <ul>
            {pending.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
          <p>
            {brokenReferences(pending.report).length} unresolved references ·{' '}
            {scanSensitive(pending.report).blocked
              ? 'Possible secrets detected — redact before publishing.'
              : 'Review screenshots and text for sensitive information.'}
          </p>
          <div
            className="prose-note"
            dangerouslySetInnerHTML={{ __html: renderMarkdown(pending.report) }}
          />
          <button
            type="button"
            className="button button-primary"
            onClick={applyImport}
          >
            Import as draft & upload private originals
          </button>
          <button
            type="button"
            className="button button-outline"
            onClick={() => setPending(null)}
          >
            Discard import
          </button>
        </div>
      )}
      <div
        className="evidence-dropzone"
        tabIndex={0}
        role="group"
        aria-label="Drop or paste evidence"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          if (!busy) addFiles(e.dataTransfer.files)
        }}
        onPaste={(e) => {
          const files = Array.from(e.clipboardData.files)
          if (files.length && !busy) {
            e.preventDefault()
            addFiles(files)
          }
        }}
      >
        <label htmlFor={fileId}>Add screenshots or supporting files</label>
        <p>
          Drop files here, or focus this area and paste a screenshot. PNG, JPEG
          and WebP images; TXT, LOG, JSON and PDF attachments stay private.
        </p>
        <input
          id={fileId}
          type="file"
          multiple
          accept=".png,.jpg,.jpeg,.webp,.txt,.log,.json,.pdf"
          disabled={busy}
          onChange={(e) => {
            addFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </div>
      {jobs.length > 0 && (
        <ul className="evidence-jobs" aria-label="Upload progress">
          {jobs.map((job) => (
            <li key={job.id}>
              <span>{job.name}</span>
              {job.preview && (
                <img
                  className="evidence-upload-preview"
                  src={job.preview}
                  alt={`Selected ${job.name}`}
                />
              )}
              <progress
                max="100"
                value={job.progress}
                aria-label={`${job.name} progress`}
              />
              <span role="status">
                {job.status === 'uploading' && job.progress >= 96
                  ? 'Verifying stored checksum…'
                  : job.status}
              </span>
              {job.status === 'uploading' && (
                <button
                  type="button"
                  onClick={() => controllers.current.get(job.id)?.abort()}
                >
                  Cancel upload
                </button>
              )}
              {['failed', 'cancelled'].includes(job.status) && (
                <>
                  <p>{job.error}</p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run(job)}
                  >
                    Retry upload
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p className="evidence-error" role="alert">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {warnings.length > 0 && (
        <div className="evidence-warning">
          <h3>Unresolved evidence references</h3>
          <ul>
            {warnings.slice(0, 12).map((r, i) => (
              <li key={i}>{r.url || 'Missing definition'}</li>
            ))}
          </ul>
          <p>
            Upload and review the matching image, or remove the reference before
            publishing.
          </p>
        </div>
      )}
      {(sensitivity.blocked || sensitivity.warnings) && (
        <p className="evidence-warning">
          {sensitivity.blocked
            ? 'Possible credentials or tokens detected. Redact them before publishing.'
            : 'Personal information or private network details may be present. Review them before publishing.'}
        </p>
      )}
      <details
        ref={libraryPanel}
        className="evidence-library-disclosure"
        open={libraryOpen}
        onToggle={(e) => setLibraryOpen(e.currentTarget.open)}
      >
        <summary>Evidence library · {ids.length} selected</summary>
        <p className="evidence-help">
          Select assets to attach them to this report. Removing a selection
          never deletes a stored file. Private originals are visible only to
          administrators.
        </p>
        {loading ? (
          <p role="status">Loading evidence library…</p>
        ) : library.length === 0 ? (
          <p>
            No evidence yet. Add a screenshot or import an evidence package to
            begin.
          </p>
        ) : (
          <ul className="evidence-library">
            {library.map((asset) => (
              <li key={asset.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={ids.includes(asset.id)}
                    onChange={(e) =>
                      e.target.checked
                        ? attach(asset)
                        : onIdsChange(ids.filter((id) => id !== asset.id))
                    }
                  />
                  <strong>{asset.filename}</strong>
                </label>
                <p className="evidence-help">
                  {asset.metadata.source_path || asset.filename}
                </p>
                <span className="evidence-classification">
                  {asset.classification === 'public'
                    ? 'Reviewed public copy · private original'
                    : 'Private original'}
                </span>
                <p>
                  {(asset.bytes / 1024).toFixed(0)} KiB · {asset.mime}
                </p>
                <label>
                  Caption
                  <input
                    value={asset.caption}
                    maxLength={1000}
                    onChange={(e) =>
                      setLibrary((list) =>
                        list.map((a) =>
                          a.id === asset.id
                            ? { ...a, caption: e.target.value }
                            : a,
                        ),
                      )
                    }
                  />
                </label>
                <div className="evidence-row-actions">
                  <button
                    type="button"
                    onClick={(e) => openOriginal(asset, e.currentTarget)}
                  >
                    View private original
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await evidenceRequest(
                          '/' + asset.id,
                          { caption: asset.caption },
                          { method: 'PATCH' },
                        )
                        setNotice('Caption saved.')
                      } catch (e) {
                        setError(e.message)
                      }
                    }}
                  >
                    Save caption
                  </button>
                  {asset.resource_type === 'image' && !asset.public_url && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={(e) => {
                        reviewTrigger.current = e.currentTarget
                        setReview(asset)
                        setReviewed(false)
                      }}
                    >
                      Review for public copy
                    </button>
                  )}
                  {asset.public_url && (
                    <button
                      type="button"
                      onClick={() => {
                        attach(asset)
                        onScreenshot?.({
                          url: asset.public_url,
                          description: asset.caption,
                        })
                        const label = (asset.caption || asset.filename).replace(
                          /[\[\]\\\n]/g,
                          '',
                        )
                        onMarkdownChange(
                          markdown + `\n\n![${label}](${asset.public_url})\n`,
                        )
                      }}
                    >
                      Insert public image
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {nextOffset !== null && (
          <button type="button" disabled={moreLoading} onClick={loadMore}>
            {moreLoading ? 'Loading more evidence…' : 'Load more evidence'}
          </button>
        )}
      </details>
      {review && (
        <div
          ref={reviewPanel}
          tabIndex={-1}
          role="region"
          aria-label="Review public image disclosure"
          className="evidence-public-review"
        >
          <h3>Confirm sanitised public image</h3>
          <p>
            This creates a PNG copy that is publicly accessible immediately,
            even while its report is a draft. Ordinary image metadata is
            stripped; provenance metadata may remain. Pixel content is not
            automatically redacted. If this original is sensitive, cancel and
            upload a separately redacted screenshot.
          </p>
          <button
            type="button"
            onClick={(e) => openOriginal(review, e.currentTarget)}
          >
            Inspect original image
          </button>
          <label>
            <input
              type="checkbox"
              checked={reviewed}
              onChange={(e) => setReviewed(e.target.checked)}
            />
            I inspected the pixels and caption. Credentials, tokens, personal
            information and sensitive network details are removed or safe to
            disclose.
          </label>
          <button
            type="button"
            className="button button-primary"
            disabled={!reviewed || busy}
            onClick={publishImage}
          >
            Create public copy
          </button>
          <button
            type="button"
            className="button button-outline"
            disabled={busy}
            onClick={() => setReview(null)}
          >
            Keep private
          </button>
        </div>
      )}
      {preview && (
        <div
          ref={privatePanel}
          tabIndex={-1}
          role="region"
          aria-label="Private evidence preview"
          className="evidence-private-preview"
        >
          <h3>Private preview · link expires in 60 seconds</h3>
          <ImageLightbox images={[preview]} />
          <button type="button" onClick={() => setPreview(null)}>
            Close private preview
          </button>
        </div>
      )}
    </section>
  )
}
