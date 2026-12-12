import { LIMITS, fileType, validateBytes } from './policy'
import { sha256 } from './package'
export async function evidenceRequest(path, body, options = {}) {
  let response
  try {
    response = await fetch('/api/admin/evidence' + path, {
      ...options,
      method: options.method || (body ? 'POST' : 'GET'),
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Network error. Your work is retained; try again.')
  }
  const json = await response.json().catch(() => ({
    error: 'The server returned an unreadable response. Try again.',
  }))
  if (!response.ok)
    throw new Error(
      response.status === 401
        ? 'Your session expired. Sign in again, then retry.'
        : json.error || 'Evidence operation failed',
    )
  return json
}
export async function uploadEvidence(
  file,
  {
    signal,
    onProgress,
    onPreview,
    path,
    caption = '',
    ticket: previousTicket,
    onTicket,
  } = {},
) {
  if (!file.size || file.size > LIMITS.file)
    throw new Error('Each file must be between 1 byte and 10 MiB')
  const mime = fileType(file.name)
  const bytes = new Uint8Array(await file.arrayBuffer())
  validateBytes(bytes, mime)
  if (mime.startsWith('image/')) {
    const image = await createImageBitmap(file)
    const valid = image.width * image.height <= LIMITS.pixels
    image.close()
    if (!valid) throw new Error('Image exceeds the 24-megapixel limit')
    signal?.throwIfAborted()
    onPreview?.(file)
  }
  signal?.throwIfAborted()
  const checksum = await sha256(bytes)
  let ticket = previousTicket
  if (!ticket) {
    ticket = await evidenceRequest(
      '/sign',
      {
        filename: file.name,
        bytes: file.size,
        sha256: checksum,
        source_path: path || `evidence/${file.name}`,
      },
      { signal },
    )
    onTicket?.(ticket)
    const form = new FormData()
    form.append('file', file)
    form.append('api_key', ticket.apiKey)
    form.append('signature', ticket.signature)
    Object.entries(ticket.params).forEach(([key, value]) =>
      form.append(key, String(value)),
    )
    await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      const abort = () => xhr.abort()
      const cleanup = () => signal?.removeEventListener('abort', abort)
      xhr.open('POST', ticket.uploadUrl)
      xhr.timeout = 180000
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable)
          onProgress?.(Math.round((e.loaded / e.total) * 95))
      }
      xhr.onerror = () => {
        cleanup()
        onTicket?.(null)
        reject(new Error('Storage connection failed. Retry this upload.'))
      }
      xhr.ontimeout = () => {
        cleanup()
        onTicket?.(null)
        reject(new Error('Storage upload timed out. Retry this file.'))
      }
      xhr.onabort = () => {
        cleanup()
        onTicket?.(null)
        reject(new DOMException('Upload cancelled', 'AbortError'))
      }
      xhr.onload = () => {
        cleanup()
        if (xhr.status >= 200 && xhr.status < 300) resolve()
        else {
          onTicket?.(null)
          reject(
            new Error(
              xhr.status === 413
                ? 'Storage rejected the file size.'
                : 'Storage rejected the upload. Check signed upload configuration and retry.',
            ),
          )
        }
      }
      signal?.addEventListener('abort', abort, { once: true })
      if (signal?.aborted) {
        cleanup()
        reject(new DOMException('Upload cancelled', 'AbortError'))
        return
      }
      xhr.send(form)
    })
  }
  onProgress?.(96)
  const asset = await evidenceRequest(
    '/complete',
    { id: ticket.id },
    { signal },
  )
  if (caption)
    await evidenceRequest(
      '/' + asset.id,
      { caption },
      { method: 'PATCH', signal },
    )
  onProgress?.(100)
  return { ...asset, caption }
}
export function readPackage(input, directory = false, signal) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./package.worker.js', import.meta.url))
    const stop = () => {
      clearTimeout(timer)
      worker.terminate()
      signal?.removeEventListener('abort', abort)
    }
    const abort = () => {
      stop()
      reject(new DOMException('Import cancelled', 'AbortError'))
    }
    const timer = setTimeout(() => {
      stop()
      reject(
        new Error(
          'Package processing exceeded 20 seconds. Reduce the package size.',
        ),
      )
    }, 20000)
    signal?.addEventListener('abort', abort, { once: true })
    worker.onerror = () => {
      stop()
      reject(
        new Error(
          'Package worker could not read this archive. Try a smaller ZIP or directory.',
        ),
      )
    }
    worker.onmessage = (e) => {
      stop()
      e.data.error ? reject(new Error(e.data.error)) : resolve(e.data.result)
    }
    ;(async () => {
      if (signal?.aborted)
        throw new DOMException('Import cancelled', 'AbortError')
      if (!directory) {
        if (input.size > LIMITS.archive) throw new Error('ZIP exceeds 40 MiB')
        const zip = await input.arrayBuffer()
        worker.postMessage({ zip }, [zip])
        return
      }
      const files = Array.from(input)
      if (
        files.length > LIMITS.files ||
        files.reduce((s, f) => s + f.size, 0) > LIMITS.total
      )
        throw new Error('Directory exceeds 64 files or 80 MiB')
      const entries = []
      for (const file of files) {
        if (file.size > LIMITS.file) throw new Error('File exceeds 10 MiB')
        const bytes = new Uint8Array(await file.arrayBuffer())
        const path = file.webkitRelativePath.split('/').slice(1).join('/')
        entries.push({ path, bytes })
      }
      worker.postMessage(
        { entries },
        entries.map((e) => e.bytes.buffer),
      )
    })().catch((error) => {
      stop()
      reject(error)
    })
  })
}
