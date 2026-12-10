import test from 'node:test'
import assert from 'node:assert/strict'
import { zipSync, strToU8 } from 'fflate'
import {
  renderMarkdown,
  extractHeadings,
  brokenReferences,
  replaceEvidenceReferences,
} from '../../lib/md.js'
import {
  safePath,
  fileType,
  validateBytes,
  safeLink,
  scanSensitive,
  LIMITS,
} from '../../lib/evidence/policy.js'
import {
  unzipPackage,
  validatePackage,
  sha256,
  inspectZip,
} from '../../lib/evidence/package.js'
import { validateContent, publicRecord } from '../../lib/evidence/content.js'
import {
  signUpload,
  verifyUpload,
  createPublicCopy,
  privateDownload,
} from '../../lib/storage.js'
import { v2 as cloudinary } from 'cloudinary'
import { createHash, createHmac } from 'node:crypto'
import { makeToken, checkAuth } from '../../lib/authGuard.js'
const png = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADUlEQVQImWNgYGD4DwABBAEAfbLI3wAAAABJRU5ErkJggg==',
    'base64',
  ),
)
const id = '11111111-1111-4111-8111-111111111111'
const entries = [
  {
    path: 'report.md',
    bytes: strToU8('# Test\n\n![Screenshot](evidence/screen.png)'),
  },
  { path: 'evidence/screen.png', bytes: png },
]
const data = {
  title: 'QA research',
  lab_date: '2026-10-23',
  category: 'Web',
  overview: 'QA overview',
  attack_vector: 'QA entry',
  exploitation_walkthrough: 'QA steps',
  mitigation: 'QA remediation',
  published: false,
}
const client = { query: async () => ({ rows: [] }) }
for (const path of [
  '../a',
  'evidence/../../a',
  '/a',
  'C:/a',
  'evidence\\a',
  'evidence/%2e%2e/a',
  'evidence//a',
  'evidence/./a',
  'evidence/a\0.png',
])
  test(`reject unsafe path ${JSON.stringify(path)}`, () =>
    assert.throws(() => safePath(path)))
for (const name of [
  'a.svg',
  'a.html',
  'a.exe',
  'a.js.png',
  'a.png.exe',
  'a.sh.png',
])
  test(`reject unsafe extension ${name}`, () =>
    assert.throws(() => fileType(name)))
test('reject MIME spoofing', () =>
  assert.throws(() =>
    validateBytes(strToU8('<svg onload=alert(1)>'), 'image/png'),
  ))
test('allow supported image signatures', () =>
  assert.doesNotThrow(() => validateBytes(png, 'image/png')))
for (const url of [
  'javascript:alert(1)',
  'data:text/html,x',
  '//evil.test',
  'https://user:pass@example.test',
  'https:\\evil.test',
])
  test(`reject unsafe URL ${url}`, () => assert.equal(safeLink(url), ''))
test('Markdown drops raw HTML and dangerous protocols', () => {
  const html = renderMarkdown(
    '<script>alert(1)</script>\n<img src=x onerror=alert(1)>\n\n[x](javascript:alert(1))\n\n![x](data:image/svg+xml,abc)',
  )
  assert.doesNotMatch(
    html,
    /<script|<img|onerror=|href="javascript:|src="data:/i,
  )
})
test('Markdown escapes code and supports GFM tables', () => {
  const html = renderMarkdown(
    '```html\n<img onerror="x">\n```\n\n| A | B |\n|---|---|\n| 1 | 2 |',
  )
  assert.match(html, /&#x3C;|&lt;/)
  assert.match(html, /<table>/)
  assert.match(html, /hljs/)
  assert.doesNotMatch(html, /<img/)
})
test('Markdown captions are text, images use trusted public URLs', () => {
  const html = renderMarkdown(
    '![Safe](https://res.cloudinary.com/test/image/upload/a.png "Caption <script>")',
  )
  assert.match(html, /<figcaption>Caption (?:&#x3C;|&lt;)script(?:>|&gt;)/)
  assert.match(html, /loading="lazy"/)
  assert.doesNotMatch(renderMarkdown('![x](https://evil.test/a.png)'), /<img/)
})
test('heading anchors match TOC and duplicates are unique', () => {
  const raw = '## Same\n\n```md\n## Not a heading\n```\n\n## Same'
  const headings = extractHeadings(raw)
  assert.equal(headings.length, 2)
  assert.equal(headings[1].id, 'section-same-1')
  for (const h of headings)
    assert.ok(renderMarkdown(raw).includes(`id="${h.id}"`))
})
test('broken references include relative and missing definitions', () =>
  assert.equal(
    brokenReferences('![a](evidence/a.png)\n[x](evidence/a.txt)').length,
    2,
  ))
test('reference-style Markdown images are remapped', () => {
  const raw = '![a][shot]\n\n[shot]: evidence/a.png'
  assert.match(
    replaceEvidenceReferences(raw, {
      'evidence/a.png': { public_url: 'https://res.cloudinary.com/test/a.png' },
    }),
    /!\[a\]\(https:/,
  )
})
test('valid ZIP imports as a draft package', async () => {
  const result = await unzipPackage(
    zipSync(Object.fromEntries(entries.map((e) => [e.path, e.bytes]))),
  )
  assert.equal(result.assets.length, 1)
  assert.equal(result.assets[0].requestedClassification, 'private')
  assert.equal(result.assets[0].sha256, await sha256(png))
})
test('ZIP rejects traversal before decompression', () =>
  assert.throws(() =>
    inspectZip(
      zipSync({ 'report.md': strToU8('x'), '../escape.txt': strToU8('x') }),
    ),
  ))
test('ZIP rejects duplicate case-insensitive names', () =>
  assert.throws(() =>
    inspectZip(
      zipSync({
        'report.md': strToU8('x'),
        'evidence/A.png': png,
        'evidence/a.png': png,
      }),
    ),
  ))
test('ZIP rejects unsupported formats', () =>
  assert.throws(() =>
    inspectZip(
      zipSync({
        'report.md': strToU8('x'),
        'evidence/x.svg': strToU8('<svg/>'),
      }),
    ),
  ))
test('ZIP rejects highly compressed expansion bombs', () =>
  assert.throws(() =>
    inspectZip(
      zipSync({
        'report.md': strToU8('x'),
        'evidence/big.txt': new Uint8Array(2 * 1024 * 1024).fill(65),
      }),
    ),
  ))
test('ZIP CRC detects corruption', async () => {
  const zip = zipSync({ 'report.md': strToU8('corrupt me') }, { level: 0 })
  zip[39] ^= 1
  await assert.rejects(() => unzipPackage(zip))
})
test('ZIP rejects encrypted entry flags', () => {
  const zip = zipSync({ 'report.md': strToU8('x') })
  new DataView(zip.buffer).setUint16(6, 1, true)
  assert.throws(() => inspectZip(zip))
})
test('directory import checks totals and root layout', async () => {
  await assert.rejects(() =>
    validatePackage([{ path: 'missing.md', bytes: strToU8('x') }]),
  )
  await assert.rejects(() =>
    validatePackage([
      { path: 'report.md', bytes: new Uint8Array(LIMITS.markdown + 1) },
    ]),
  )
})
test('manifest checksum mismatch is rejected', async () => {
  await assert.rejects(
    () =>
      validatePackage([
        ...entries,
        {
          path: 'manifest.json',
          bytes: strToU8(
            JSON.stringify({
              version: 1,
              evidence: [
                { path: 'evidence/screen.png', sha256: '0'.repeat(64) },
              ],
            }),
          ),
        },
      ]),
    /Checksum mismatch/,
  )
})
test('manifest retains structured fields but never publication flags', async () => {
  const result = await validatePackage([
    ...entries,
    {
      path: 'manifest.json',
      bytes: strToU8(
        JSON.stringify({
          version: 1,
          metadata: {
            title: 'A',
            cvss_score: 8.1,
            tools_used: ['nmap'],
            published: true,
          },
          evidence: [],
        }),
      ),
    },
  ])
  assert.equal(result.metadata.cvss_score, 8.1)
  assert.equal(result.metadata.published, undefined)
})
test('manifest rejects malformed metadata before editor use', async () =>
  assert.rejects(() =>
    validatePackage([
      ...entries,
      {
        path: 'manifest.json',
        bytes: strToU8('{"metadata":{"title":{"bad":true}}}'),
      },
    ]),
  ))
test('known credentials block publication', () => {
  for (const value of [
    '-----BEGIN PRIVATE KEY-----',
    'Bearer ' + 'a'.repeat(25),
    'api_key="' + 'a'.repeat(25) + '"',
  ])
    assert.equal(scanSensitive(value).blocked, true)
})
test('private network and personal details require review', () => {
  assert.equal(scanSensitive('192.168.1.10').warnings, true)
  assert.equal(scanSensitive('person@example.com').warnings, true)
  assert.equal(scanSensitive('[REDACTED]').blocked, false)
})
test('drafts can retain private content without publishing', async () =>
  assert.equal(
    (
      await validateContent(
        { ...data, report_markdown: '![x](evidence/a.png)' },
        null,
        'writeups',
        client,
      )
    ).published,
    false,
  ))
test('publishing requires explicit review', async () =>
  assert.rejects(
    () =>
      validateContent({ ...data, published: true }, null, 'writeups', client),
    /review/,
  ))
test('publishing blocks credentials despite confirmation', async () =>
  assert.rejects(
    () =>
      validateContent(
        {
          ...data,
          published: true,
          security_reviewed: true,
          overview: 'Bearer ' + 'a'.repeat(25),
        },
        null,
        'writeups',
        client,
      ),
    /credentials/,
  ))
test('publishing blocks unresolved relative evidence', async () =>
  assert.rejects(
    () =>
      validateContent(
        {
          ...data,
          published: true,
          security_reviewed: true,
          report_markdown: '![x](evidence/a.png)',
        },
        null,
        'writeups',
        client,
      ),
    /references/,
  ))
test('new screenshot external URLs are rejected', async () =>
  assert.rejects(
    () =>
      validateContent(
        {
          ...data,
          screenshots: [{ url: 'https://evil.test/a.png', description: '' }],
        },
        null,
        'writeups',
        client,
      ),
    /Screenshots/,
  ))
test('existing screenshot URLs remain unchanged', async () => {
  const screenshots = [
    { url: 'https://legacy.example/a.png', description: 'Existing' },
  ]
  const result = await validateContent(
    { ...data, screenshots },
    { screenshots },
    'writeups',
    client,
  )
  assert.deepEqual(result.screenshots, screenshots)
})
test('public projection never includes private evidence identifiers', () =>
  assert.equal(
    publicRecord({ evidence_ids: [id], screenshots: [], refs: [] })
      .evidence_ids,
    undefined,
  ))
test('invalid date and CVSS are rejected', async () => {
  await assert.rejects(() =>
    validateContent(
      { ...data, lab_date: '2026-02-31' },
      null,
      'writeups',
      client,
    ),
  )
  await assert.rejects(() =>
    validateContent({ ...data, cvss_score: 11 }, null, 'writeups', client),
  )
})
test('Cloudinary signature locks private parameters and expires after five minutes', () => {
  process.env.CLOUDINARY_CLOUD_NAME = 'qa-cloud'
  process.env.CLOUDINARY_API_KEY = 'qa-key'
  process.env.CLOUDINARY_API_SECRET = 'qa-fake-secret'
  const signed = signUpload({
    public_id: 'neon/originals/' + id,
    resource_type: 'image',
  })
  assert.equal(signed.params.type, 'authenticated')
  assert.equal(signed.params.overwrite, false)
  assert.equal(signed.params.allowed_formats, 'png,jpg,jpeg,webp')
  assert.ok(
    Math.abs(signed.params.timestamp + 3600 - Date.now() / 1000 - 300) < 2,
  )
  assert.equal(
    signed.signature,
    cloudinary.utils.api_sign_request(signed.params, 'qa-fake-secret'),
  )
  assert.equal(JSON.stringify(signed).includes('qa-fake-secret'), false)
})
test('server verifies provider bytes, classification and original SHA-256', async () => {
  const previousResource = cloudinary.api.resource,
    previousFetch = global.fetch
  const checksum = createHash('sha256').update(png).digest('hex')
  const asset = {
    id,
    public_id: 'neon/originals/' + id,
    resource_type: 'image',
    bytes: png.length,
    mime: 'image/png',
    sha256: checksum,
    filename: 'a.png',
  }
  try {
    cloudinary.api.resource = async () => ({
      public_id: asset.public_id,
      type: 'authenticated',
      resource_type: 'image',
      bytes: png.length,
      width: 1,
      height: 1,
      format: 'png',
    })
    global.fetch = async () => new Response(png)
    assert.equal((await verifyUpload(asset)).format, 'png')
    await assert.rejects(
      () => verifyUpload({ ...asset, sha256: '0'.repeat(64) }),
      /checksum/,
    )
    cloudinary.api.resource = async () => ({
      public_id: asset.public_id,
      type: 'upload',
      resource_type: 'image',
      bytes: png.length,
      width: 1,
      height: 1,
      format: 'png',
    })
    await assert.rejects(() => verifyUpload(asset), /ticket/)
  } finally {
    cloudinary.api.resource = previousResource
    global.fetch = previousFetch
  }
})
test('public copy uses provider-selected private source and strips metadata', async () => {
  const original = cloudinary.uploader.upload
  try {
    cloudinary.uploader.upload = async (source, options) => {
      assert.ok(
        source.startsWith(
          'https://api.cloudinary.com/v1_1/qa-cloud/image/download?',
        ),
      )
      assert.equal(options.format, 'png')
      assert.equal(options.overwrite, false)
      assert.deepEqual(options.transformation[1].flags, [
        'strip_profile',
        'force_strip',
      ])
      return {
        type: 'upload',
        resource_type: 'image',
        public_id: `neon/public/${id}`,
        format: 'png',
        secure_url:
          `https://res.cloudinary.com/qa-cloud/image/upload/neon/public/${id}.png`,
      }
    }
    assert.ok(
      (
        await createPublicCopy({
          id,
          public_id: 'neon/originals/' + id,
          resource_type: 'image',
          format: 'png',
        })
      ).url,
    )
  } finally {
    cloudinary.uploader.upload = original
  }
})
test('private downloads have short expiry and attachment delivery for raw artifacts', () => {
  const url = new URL(
    privateDownload({
      public_id: 'neon/originals/a.txt',
      resource_type: 'raw',
      format: 'txt',
    }),
  )
  assert.equal(url.searchParams.get('type'), 'authenticated')
  assert.equal(url.searchParams.get('attachment'), 'true')
  assert.ok(Number(url.searchParams.get('expires_at')) < Date.now() / 1000 + 61)
})

test('admin sessions fail closed for legacy signed tokens and missing configuration', async () => {
  const oldHash = process.env.ADMIN_PASSWORD_HASH
  const oldSecret = process.env.SESSION_SECRET
  delete process.env.ADMIN_PASSWORD_HASH
  const expired = 'a'.repeat(64) + '.' + (Math.floor(Date.now() / 1000) - 86401)
  const signed = expired + '.' + createHmac('sha256', 'qa-test-only').update(expired).digest('hex')
  assert.equal(await checkAuth({ cookies: { admin_session: signed } }), false)
  assert.equal(await checkAuth({ cookies: { admin_session: 'a'.repeat(64) } }), false)
  await assert.rejects(makeToken(), /not configured/)
  if (oldHash === undefined) delete process.env.ADMIN_PASSWORD_HASH
  else process.env.ADMIN_PASSWORD_HASH = oldHash
  if (oldSecret === undefined) delete process.env.SESSION_SECRET
  else process.env.SESSION_SECRET = oldSecret
})

test('ZIP rejects symlinks and directory entries with payloads', () => {
  const zip = zipSync({ 'report.md': strToU8('x') })
  const view = new DataView(zip.buffer)
  let at = 0
  while (view.getUint32(at, true) !== 0x02014b50) at++
  view.setUint32(at + 38, 0xa1ff0000, true)
  assert.throws(() => inspectZip(zip), /linked/)
  assert.throws(() =>
    inspectZip(
      zipSync({ 'report.md': strToU8('x'), 'evidence/': strToU8('payload') }),
    ),
  )
})
test('manifest rejects missing files and checksum format errors', async () => {
  for (const evidence of [
    [{ path: 'evidence/missing.png' }],
    [{ path: 'evidence/screen.png', sha256: 'bad' }],
  ])
    await assert.rejects(() =>
      validatePackage([
        ...entries,
        {
          path: 'manifest.json',
          bytes: strToU8(JSON.stringify({ version: 1, evidence })),
        },
      ]),
    )
})
test('identical basenames in distinct directories retain distinct paths', async () => {
  const result = await validatePackage([
    ...entries,
    { path: 'evidence/other/screen.png', bytes: png },
  ])
  assert.equal(result.assets.length, 2)
  assert.notEqual(result.assets[0].path, result.assets[1].path)
})
test('supported private artifacts validate by content', () => {
  validateBytes(strToU8('{"test":true}'), 'application/json')
  validateBytes(strToU8('illustrative log'), 'text/plain')
  validateBytes(strToU8('%PDF-1.7\n'), 'application/pdf')
  assert.throws(() => validateBytes(strToU8('not json'), 'application/json'))
})
test('file count and oversized total are rejected before resource processing', async () => {
  await assert.rejects(() =>
    validatePackage([
      { path: 'report.md', bytes: strToU8('x') },
      ...Array.from({ length: 64 }, (_, i) => ({
        path: `evidence/${i}.txt`,
        bytes: strToU8('x'),
      })),
    ]),
  )
  assert.throws(() => inspectZip(new Uint8Array(LIMITS.archive + 1)))
})

test('cancelling during image decode closes the bitmap without creating a late preview', async () => {
  const { uploadEvidence } = await import('../../lib/evidence/client.js')
  const original = global.createImageBitmap
  const controller = new AbortController()
  let release,
    closed = 0,
    previews = 0
  global.createImageBitmap = async () => {
    await new Promise((resolve) => {
      release = resolve
    })
    return { width: 1, height: 1, close: () => closed++ }
  }
  try {
    const task = uploadEvidence(
      new File([png], 'decode.png', { type: 'image/png' }),
      { signal: controller.signal, onPreview: () => previews++ },
    )
    while (!release) await new Promise((resolve) => setImmediate(resolve))
    controller.abort()
    release()
    await assert.rejects(task, (error) => error.name === 'AbortError')
    assert.equal(closed, 1)
    assert.equal(previews, 0)
  } finally {
    global.createImageBitmap = original
  }
})

test('oversized pixel dimensions are rejected before native decoding', () => {
  const oversized = new Uint8Array(png)
  const view = new DataView(oversized.buffer)
  view.setUint32(16, 50000)
  view.setUint32(20, 50000)
  assert.throws(() => validateBytes(oversized, 'image/png'), /24-megapixel/)
})

test('fenced technical examples are keyboard-focusable labelled scroll regions',()=>{
  const html=renderMarkdown('```sh\ncurl --head https://example.invalid/\n```')
  assert.match(html,/<pre[^>]*tabindex="0"/)
  assert.match(html,/role="region"/)
  assert.match(html,/aria-label="Code example"/)
  assert.ok(html.includes('curl'))
})
