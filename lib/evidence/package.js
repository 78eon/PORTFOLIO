import { Unzip, UnzipInflate } from 'fflate'
import { LIMITS, safePath, fileType, validateBytes } from './policy'

export async function sha256(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
}
function enforceNames(entries) {
  if (entries.length > LIMITS.files)
    throw new Error('Package exceeds the 64-file limit')
  const seen = new Set()
  let total = 0
  for (const entry of entries) {
    safePath(entry.path)
    const key = entry.path.toLowerCase()
    if (seen.has(key))
      throw new Error('Duplicate or case-colliding paths in package')
    seen.add(key)
    total += entry.size
    const max =
      entry.path === 'report.md'
        ? LIMITS.markdown
        : entry.path === 'manifest.json'
          ? LIMITS.manifest
          : LIMITS.file
    if (!entry.size || entry.size > max || total > LIMITS.total)
      throw new Error('Package exceeds file or total size limits')
    if (
      !['report.md', 'manifest.json'].includes(entry.path) &&
      !entry.path.startsWith('evidence/')
    )
      throw new Error(
        'Package must contain report.md, optional manifest.json and evidence/ files only',
      )
    if (entry.path.startsWith('evidence/')) fileType(entry.path)
  }
  if (!seen.has('report.md') || !entries.some((e) => e.path === 'report.md'))
    throw new Error('Package requires report.md at its root')
}
// Inspect the central directory before inflation: prevents oversized allocation,
// rejects encryption, ZIP64, symlinks, overlapping names and unsupported methods.
export function inspectZip(data) {
  const bytes = new Uint8Array(data)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (bytes.length > LIMITS.archive || bytes.length < 22)
    throw new Error('ZIP must be at most 40 MiB')
  let end = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--)
    if (
      view.getUint32(i, true) === 0x06054b50 &&
      i + 22 + view.getUint16(i + 20, true) === bytes.length
    ) {
      end = i
      break
    }
  if (end < 0) throw new Error('Invalid ZIP directory')
  const count = view.getUint16(end + 10, true)
  let offset = view.getUint32(end + 16, true)
  if (
    view.getUint16(end + 4, true) ||
    view.getUint16(end + 6, true) ||
    count !== view.getUint16(end + 8, true) ||
    count > LIMITS.files + 16 ||
    offset + view.getUint32(end + 12, true) !== end
  )
    throw new Error('Split, ZIP64 or oversized archives are unsupported')
  const entries = []
  const decoder = new TextDecoder('utf-8', { fatal: true })
  for (let i = 0; i < count; i++) {
    if (offset + 46 > end || view.getUint32(offset, true) !== 0x02014b50)
      throw new Error('Invalid ZIP entry')
    const flags = view.getUint16(offset + 8, true)
    const method = view.getUint16(offset + 10, true)
    const compressed = view.getUint32(offset + 20, true)
    const size = view.getUint32(offset + 24, true)
    const nameLength = view.getUint16(offset + 28, true),
      extra = view.getUint16(offset + 30, true),
      comment = view.getUint16(offset + 32, true)
    const mode = view.getUint32(offset + 38, true) >>> 16
    const name = decoder.decode(
      bytes.slice(offset + 46, offset + 46 + nameLength),
    )
    if (
      flags & 1 ||
      ![0, 8].includes(method) ||
      (mode & 0xf000) === 0xa000 ||
      size === 0xffffffff ||
      compressed === 0xffffffff ||
      offset + 46 + nameLength + extra + comment > end
    )
      throw new Error(
        'Encrypted, linked or unsupported ZIP entries are rejected',
      )
    safePath(name.endsWith('/') ? name.slice(0, -1) : name)
    const local = view.getUint32(offset + 42, true)
    if (
      local + 30 > view.getUint32(end + 16, true) ||
      view.getUint32(local, true) !== 0x04034b50
    )
      throw new Error('Invalid local ZIP header')
    const localName = decoder.decode(
      bytes.slice(local + 30, local + 30 + view.getUint16(local + 26, true)),
    )
    const payloadEnd =
      local +
      30 +
      view.getUint16(local + 26, true) +
      view.getUint16(local + 28, true) +
      compressed
    if (payloadEnd > view.getUint32(end + 16, true))
      throw new Error('ZIP payload overlaps its directory')
    if (
      !(flags & 8) &&
      (view.getUint32(local + 18, true) !== compressed ||
        view.getUint32(local + 22, true) !== size)
    )
      throw new Error('Conflicting ZIP sizes')
    if (
      localName !== name ||
      view.getUint16(local + 8, true) !== method ||
      view.getUint16(local + 6, true) !== flags
    )
      throw new Error('Conflicting ZIP entry headers')
    if (!name.endsWith('/')) {
      if (
        size > LIMITS.file ||
        (size > 1024 * 1024 && size > Math.max(compressed, 1) * 200)
      )
        throw new Error('Archive expansion limit exceeded')
      entries.push({ path: name, size, crc: view.getUint32(offset + 16, true) })
    } else if (size !== 0) throw new Error('Invalid directory entry')
    offset += 46 + nameLength + extra + comment
  }
  if (offset !== end) throw new Error('Invalid ZIP directory length')
  enforceNames(entries)
  return entries
}
export async function unzipPackage(buffer) {
  const expected = inspectZip(buffer)
  const names = new Map(expected.map((e) => [e.path, e.size]))
  const checksums = new Map(expected.map((e) => [e.path, e.crc]))
  const entries = []
  let total = 0
  let fault
  const unzip = new Unzip((file) => {
    if (file.name.endsWith('/')) return
    if (!names.has(file.name)) {
      fault = new Error('Unexpected ZIP entry')
      file.terminate()
      return
    }
    const chunks = []
    let size = 0
    file.ondata = (error, data, final) => {
      if (error) {
        fault = error
        return
      }
      size += data.length
      total += data.length
      if (size > names.get(file.name) || total > LIMITS.total) {
        fault = new Error('Archive expansion limit exceeded')
        file.terminate()
        return
      }
      chunks.push(data)
      if (final) {
        if (size !== names.get(file.name)) {
          fault = new Error('ZIP entry size mismatch')
          return
        }
        const bytes = new Uint8Array(size)
        let at = 0
        chunks.forEach((c) => {
          bytes.set(c, at)
          at += c.length
        })
        if (crc32(bytes) !== checksums.get(file.name)) {
          fault = new Error('ZIP checksum mismatch')
          return
        }
        entries.push({ path: file.name, bytes })
        names.delete(file.name)
      }
    }
    file.start()
  })
  unzip.register(UnzipInflate)
  const source = new Uint8Array(buffer)
  for (let i = 0; i < source.length; i += 1024) {
    unzip.push(source.subarray(i, i + 1024), i + 1024 >= source.length)
    if (fault) throw fault
  }
  if (fault) throw fault
  if (names.size) throw new Error('Incomplete ZIP archive')
  return validatePackage(entries)
}
export async function validatePackage(entries) {
  enforceNames(entries.map((e) => ({ path: e.path, size: e.bytes.byteLength })))
  const decoder = new TextDecoder('utf-8', { fatal: true })
  const report = decoder.decode(
    entries.find((e) => e.path === 'report.md').bytes,
  )
  const manifestEntry = entries.find((e) => e.path === 'manifest.json')
  const manifest = manifestEntry
    ? JSON.parse(decoder.decode(manifestEntry.bytes))
    : {}
  if (
    !manifest ||
    Array.isArray(manifest) ||
    typeof manifest !== 'object' ||
    (manifest.version !== undefined && manifest.version !== 1)
  )
    throw new Error('Manifest must be a version 1 object')
  if (
    manifest.evidence !== undefined &&
    (!Array.isArray(manifest.evidence) ||
      manifest.evidence.length > LIMITS.files)
  )
    throw new Error('Invalid manifest evidence list')
  const metadata = {}
  const allowed = [
    'title',
    'slug',
    'category',
    'lab_date',
    'note_date',
    'cvss_score',
    'difficulty',
    'lab_environment',
    'overview',
    'summary',
    'attack_vector',
    'mitigation',
    'key_takeaways',
    'tools_used',
    'tags',
    'refs',
  ]
  if (
    manifest.metadata &&
    (typeof manifest.metadata !== 'object' || Array.isArray(manifest.metadata))
  )
    throw new Error('Invalid metadata')
  for (const key of allowed)
    if (manifest.metadata?.[key] !== undefined)
      metadata[key] = manifest.metadata[key]
  for (const [key, value] of Object.entries(metadata)) {
    if (['tools_used', 'tags'].includes(key)) {
      if (
        !Array.isArray(value) ||
        value.length > 64 ||
        value.some((v) => typeof v !== 'string' || v.length > 100)
      )
        throw new Error('Invalid manifest list metadata')
    } else if (key === 'refs') {
      if (
        !Array.isArray(value) ||
        value.length > 64 ||
        value.some(
          (v) =>
            !v ||
            typeof v.label !== 'string' ||
            typeof v.url !== 'string' ||
            v.label.length > 500 ||
            v.url.length > 2000,
        )
      )
        throw new Error('Invalid reference metadata')
    } else if (key === 'cvss_score') {
      if (
        value !== null &&
        (!Number.isFinite(Number(value)) ||
          Number(value) < 0 ||
          Number(value) > 10)
      )
        throw new Error('Invalid CVSS metadata')
    } else if (typeof value !== 'string' || value.length > 20000)
      throw new Error('Invalid manifest text metadata')
  }
  const declared = new Map()
  for (const item of manifest.evidence || []) {
    if (
      !item ||
      typeof item !== 'object' ||
      typeof item.path !== 'string' ||
      !item.path.startsWith('evidence/')
    )
      throw new Error('Invalid evidence entry')
    safePath(item.path)
    if (
      declared.has(item.path) ||
      !['public', 'private', undefined].includes(item.classification) ||
      (item.sha256 !== undefined && !/^[a-f0-9]{64}$/.test(item.sha256)) ||
      (item.caption !== undefined &&
        (typeof item.caption !== 'string' || item.caption.length > 1000))
    )
      throw new Error('Invalid or duplicate evidence metadata')
    declared.set(item.path, item)
  }
  const assets = []
  for (const entry of entries.filter((e) => e.path.startsWith('evidence/'))) {
    const mime = fileType(entry.path)
    validateBytes(entry.bytes, mime)
    const checksum = await sha256(entry.bytes)
    const info = declared.get(entry.path)
    if (info?.sha256 && info.sha256 !== checksum)
      throw new Error(`Checksum mismatch: ${entry.path}`)
    assets.push({
      path: entry.path,
      bytes: entry.bytes,
      mime,
      sha256: checksum,
      caption: info?.caption || '',
      requestedClassification: info?.classification || 'private',
    })
    declared.delete(entry.path)
  }
  if (declared.size)
    throw new Error('Manifest references a missing evidence file')
  return {
    report,
    metadata,
    assets,
    warnings: [
      'Imported content is a draft. All originals remain private; public images require separate review.',
    ],
  }
}

function crc32(bytes) {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++)
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}
