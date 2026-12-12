const qaState = require('../qa/environment.cjs').verify()
const providerRoot = require('../qa/private-files.cjs').privateDirectory(qaState.state, 'evidence-provider')
if(new URL(process.env.QA_BASE_URL).port!=='3100')throw Error('Legacy suite requires owned QA_PORT=3100 fixture server; not part of current CI')
if (process.env.QA_DISPOSABLE !== '1' || !process.env.QA_PASSWORD)
  throw Error('Disposable QA environment required')
const { chromium, request } = require('playwright'),
  { AxeBuilder } = require('@axe-core/playwright'),
  fs = require('node:fs'),
  crypto = require('node:crypto'),
  path = require('node:path'),
  zlib = require('node:zlib'),
  { zipSync, strToU8 } = require('fflate')
const base = 'http://localhost:3100',
  checks = [],
  ids = [],
  run = Date.now()
const small = largePng(1, 1)
function check(name, value) {
  checks.push({ name, passed: !!value })
  console.log(value ? 'PASS' : 'FAIL', name)
  if (!value) throw Error(name)
}
function store(id, buffer, mime) {
  // Shared provider fixtures live only inside this owned private QA run.
  fs.writeFileSync(
    path.join(
      providerRoot,
      crypto.createHash('sha256').update(id).digest('hex') + '.json',
    ),
    JSON.stringify({
      base64: buffer.toString('base64'),
      format:
        mime === 'image/jpeg'
          ? 'jpg'
          : mime === 'image/webp'
            ? 'webp'
            : mime === 'image/png'
              ? 'png'
              : undefined,
    }),
    { mode: 0o600, flag: 'wx' },
  )
}
function crc32(buffer) {
  let c = 0xffffffff
  for (const byte of buffer) {
    c ^= byte
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0)
  }
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, body) {
  const t = Buffer.from(type),
    n = Buffer.alloc(4),
    c = Buffer.alloc(4)
  n.writeUInt32BE(body.length)
  c.writeUInt32BE(crc32(Buffer.concat([t, body])))
  return Buffer.concat([n, t, body, c])
}
function largePng(w = 1400, h = 1000) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(w, 0)
  header.writeUInt32BE(h, 4)
  header[8] = 8
  header[9] = 6
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++)
    crypto.randomFillSync(raw, y * (w * 4 + 1) + 1, w * 4)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
;(async () => {
  const api = await request.newContext({
    baseURL: base,
    extraHTTPHeaders: { Origin: base },
  })
  const anon = await request.newContext({
    baseURL: base,
    extraHTTPHeaders: { Origin: base },
  })
  check(
    'signature API rejects anonymous callers',
    (await anon.post('/api/admin/evidence/sign', { data: {} })).status() ===
      401,
  )
  check(
    'library rejects anonymous callers',
    (await anon.get('/api/admin/evidence')).status() === 401,
  )
  check(
    'login succeeds',
    (
      await api.post('/api/auth/check', {
        data: { password: process.env.QA_PASSWORD },
      })
    ).ok(),
  )
  const malicious = await request.newContext({
    baseURL: base,
    storageState: await api.storageState(),
    extraHTTPHeaders: { Origin: 'https://evil.example' },
  })
  check(
    'cross-origin signature request denied',
    (
      await malicious.post('/api/admin/evidence/sign', { data: {} })
    ).status() === 403,
  )
  check(
    'Base64 endpoint retired',
    (
      await api.post('/api/admin/upload-image', {
        data: { data: 'abc', contentType: 'image/png' },
      })
    ).status() === 410,
  )
  check(
    'invalid extension denied',
    (
      await api.post('/api/admin/evidence/sign', {
        data: { filename: 'payload.svg', bytes: 10, sha256: '0'.repeat(64) },
      })
    ).status() === 400,
  )
  check(
    'oversized signature request denied',
    (
      await api.post('/api/admin/evidence/sign', {
        data: {
          filename: 'large.png',
          bytes: 11 * 1024 * 1024,
          sha256: '0'.repeat(64),
        },
      })
    ).status() === 400,
  )
  check(
    'external URL is not an upload request',
    (
      await api.post('/api/admin/evidence/sign', {
        data: { url: 'https://evil.example/a.png' },
      })
    ).status() === 400,
  )
  const data = {
    title: 'QA evidence integration ' + Date.now(),
    lab_date: '2026-10-23',
    category: 'Web',
    overview: 'Safe lab overview',
    attack_vector: 'Authorised QA',
    exploitation_walkthrough: 'Steps',
    mitigation: 'Fix',
    published: false,
    report_markdown: '# QA report',
  }
  const created = await api.post('/api/admin/create', { data })
  check('draft writeup created', created.status() === 201)
  const record = await created.json()
  ids.push(['/api/writeups/', record.id])
  check(
    'unpublished writeup detail is private',
    (await anon.get('/api/writeups/' + record.id)).status() === 404,
  )
  check(
    'draft cannot publish without confirmation',
    (
      await api.patch('/api/writeups/' + record.id, {
        data: { published: true },
      })
    ).status() === 400,
  )
  check(
    'secrets block publication despite review',
    (
      await api.patch('/api/writeups/' + record.id, {
        data: {
          published: true,
          security_reviewed: true,
          report_markdown: 'Bearer ' + 'a'.repeat(25),
        },
      })
    ).status() === 400,
  )
  check(
    'broken evidence prevents publication',
    (
      await api.patch('/api/writeups/' + record.id, {
        data: {
          published: true,
          security_reviewed: true,
          report_markdown: '![Missing](evidence/missing.png)',
        },
      })
    ).status() === 400,
  )
  check(
    'private asset URL prevents publication',
    (
      await api.patch('/api/writeups/' + record.id, {
        data: {
          published: true,
          security_reviewed: true,
          report_markdown:
            '![Private](https://res.cloudinary.com/qa-cloud/image/authenticated/secret.png)',
        },
      })
    ).status() === 400,
  )
  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1100 },
    storageState: await api.storageState(),
  })
  await context.addInitScript(() =>
    localStorage.setItem('cookie_consent', 'declined'),
  )
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  let failUpload = false,
    delayUpload = false,
    cloudUploads = 0,
    directParametersValid = true,
    maxSignatureBody = 0
  page.on('request', (req) => {
    if (req.url().endsWith('/evidence/sign'))
      maxSignatureBody = Math.max(
        maxSignatureBody,
        req.postDataBuffer()?.length || 0,
      )
  })
  await context.route('https://api.cloudinary.com/**', async (route) => {
    const req = route.request()
    if (req.url().includes('/download?')) {
      const u = new URL(req.url())
      const file = path.join(
        providerRoot,
        crypto
          .createHash('sha256')
          .update(u.searchParams.get('public_id'))
          .digest('hex') + '.json',
      )
      const asset = JSON.parse(fs.readFileSync(file, 'utf8'))
      return route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: Buffer.from(asset.base64, 'base64'),
      })
    }
    if (failUpload) {
      failUpload = false
      return route.fulfill({ status: 500, body: '{}' })
    }
    if (delayUpload) {
      await new Promise((r) => setTimeout(r, 1200))
      delayUpload = false
    }
    const form = await new Request('http://localhost', {
      method: 'POST',
      headers: { 'content-type': req.headers()['content-type'] },
      body: req.postDataBuffer(),
    }).formData()
    const file = form.get('file')
    const bytes = Buffer.from(await file.arrayBuffer())
    store(form.get('public_id'), bytes, file.type)
    cloudUploads++
    directParametersValid =
      directParametersValid && form.get('type') === 'authenticated'
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '{"ok":true}',
    })
  })
  await context.route('https://res.cloudinary.com/qa-cloud/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: small }),
  )
  await page.goto(base + '/qa-admin/edit/' + record.id)
  await page
    .getByText('Loading evidence library…', { exact: true })
    .waitFor({ state: 'hidden' })
  const input = page.locator('input[type=file][accept*=".png"]')
  await input.setInputFiles({
    name: 'qa-small-' + run + '.png',
    mimeType: 'image/png',
    buffer: small,
  })
  await page
    .getByText('Original verified and stored privately.', { exact: false })
    .waitFor()
  check(
    'small screenshot registered privately',
    await page
      .locator('.evidence-library')
      .getByText('qa-small-' + run + '.png', { exact: true })
      .isVisible(),
  )
  const countBefore = cloudUploads
  const large = largePng()
  check(
    'large screenshot exceeds old Vercel request boundary',
    large.length > 4.5 * 1024 * 1024,
  )
  await input.setInputFiles({
    name: 'qa-large-' + run + '.png',
    mimeType: 'image/png',
    buffer: large,
  })
  await page
    .locator('.evidence-library')
    .getByText('qa-large-' + run + '.png', { exact: true })
    .waitFor({ timeout: 30000 })
  check(
    'large screenshot bypasses function payload',
    cloudUploads === countBefore + 1 && maxSignatureBody < 2048,
  )
  await page
    .getByRole('button', { name: 'View private original', exact: true })
    .first()
    .press('Enter')
  await page
    .getByRole('heading', {
      name: 'Private preview · link expires in 60 seconds',
    })
    .waitFor()
  check(
    'private preview receives focus',
    await page
      .locator('.evidence-private-preview')
      .evaluate((el) => el === document.activeElement),
  )
  check(
    'private preview available after authenticated request',
    (await page.locator('.evidence-private-preview img').count()) === 1,
  )
  await page
    .getByRole('button', { name: 'Close private preview', exact: true })
    .click()
  check(
    'private preview restores focus to its control',
    await page
      .getByRole('button', { name: 'View private original', exact: true })
      .first()
      .evaluate((el) => el === document.activeElement),
  )
  await page
    .getByRole('button', { name: 'Review for public copy', exact: true })
    .first()
    .press('Enter')
  check(
    'public review receives focus',
    await page
      .locator('.evidence-public-review')
      .evaluate((el) => el === document.activeElement),
  )
  await page.getByRole('button', { name: 'Keep private', exact: true }).click()
  check(
    'public review restores focus to its initiating control',
    await page
      .getByRole('button', { name: 'Review for public copy', exact: true })
      .first()
      .evaluate((el) => el === document.activeElement),
  )
  await page
    .getByRole('button', { name: 'Review for public copy', exact: true })
    .first()
    .click()
  check(
    'public copy requires explicit pixel review',
    await page
      .getByRole('button', { name: 'Create public copy', exact: true })
      .isDisabled(),
  )
  await page.locator('.evidence-public-review input[type=checkbox]').check()
  await page
    .getByRole('button', { name: 'Create public copy', exact: true })
    .click()
  await page.getByText('Public PNG copy created.', { exact: false }).waitFor()
  check(
    'public copy created separately',
    (await page
      .getByText('Reviewed public copy · private original', { exact: true })
      .count()) > 0,
  )
  failUpload = true
  await input.setInputFiles({
    name: 'qa-retry-' + run + '.png',
    mimeType: 'image/png',
    buffer: small,
  })
  await page
    .getByRole('button', { name: 'Retry upload', exact: true })
    .waitFor()
  await page.getByRole('button', { name: 'Retry upload', exact: true }).click()
  await page
    .locator('.evidence-library')
    .getByText('qa-retry-' + run + '.png', { exact: true })
    .waitFor()
  check('failed upload retries with fresh ticket', true)
  let failVerification = true
  await page.route('**/api/admin/evidence/complete', (route) => {
    if (failVerification) {
      failVerification = false
      return route.fulfill({
        status: 502,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'QA verification unavailable. Retry verification.',
        }),
      })
    }
    return route.continue()
  })
  const verifyUploadsBefore = cloudUploads
  await input.setInputFiles({
    name: 'qa-verify-' + run + '.png',
    mimeType: 'image/png',
    buffer: small,
  })
  await page
    .getByRole('button', { name: 'Retry upload', exact: true })
    .waitFor()
  await page.getByRole('button', { name: 'Retry upload', exact: true }).click()
  await page
    .locator('.evidence-library')
    .getByText('qa-verify-' + run + '.png', { exact: true })
    .waitFor()
  check(
    'verification retry reuses stored upload without resending bytes',
    cloudUploads === verifyUploadsBefore + 1,
  )
  delayUpload = true
  await input.setInputFiles({
    name: 'qa-cancel-' + run + '.png',
    mimeType: 'image/png',
    buffer: small,
  })
  await page.getByRole('button', { name: 'Cancel upload', exact: true }).click()
  await page
    .getByText('Upload cancelled. You can retry.', { exact: true })
    .waitFor()
  check('upload cancellation retains retry state', true)
  await page.locator('input[type=file][accept^=".md"]').setInputFiles({
    name: 'report.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from(
      '## Imported report\n\n| Tool | Result |\n|---|---|\n| nmap | illustrative |\n\n![Missing](evidence/missing.png)',
    ),
  })
  await page
    .getByRole('heading', { name: 'Review import', exact: true })
    .waitFor()
  check(
    'Markdown import is previewed before application',
    (await page.locator('.evidence-import-preview table').count()) === 1,
  )
  await page
    .getByRole('button', {
      name: 'Import as draft & upload private originals',
      exact: true,
    })
    .click()
  check(
    'import preserves unpublished status',
    !(await page
      .getByLabel('Published (visible on public site)', { exact: true })
      .isChecked()),
  )
  check(
    'broken references are visible',
    await page
      .getByRole('heading', { name: 'Unresolved evidence references' })
      .isVisible(),
  )
  const zip = zipSync({
    'report.md': strToU8(
      '## ZIP report\n\n![Screenshot](evidence/package.png)',
    ),
    'manifest.json': strToU8(
      JSON.stringify({
        version: 1,
        metadata: {
          title: 'QA imported package',
          cvss_score: 7.5,
          tools_used: ['nmap'],
          tags: ['QA'],
        },
        evidence: [
          {
            path: 'evidence/package.png',
            caption: 'Sanitised QA screenshot',
            sha256: crypto.createHash('sha256').update(small).digest('hex'),
            classification: 'public',
          },
        ],
      }),
    ),
    'evidence/package.png': small,
  })
  await page.locator('input[type=file][accept^=".zip"]').setInputFiles({
    name: 'evidence.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from(zip),
  })
  await page
    .getByRole('heading', { name: 'Review import', exact: true })
    .waitFor({ timeout: 30000 })
  check(
    'ZIP parsed by browser worker',
    await page
      .locator('.evidence-import-preview')
      .getByText('1 assets.', { exact: false })
      .isVisible(),
  )
  await page
    .getByRole('button', {
      name: 'Import as draft & upload private originals',
      exact: true,
    })
    .click()
  await page
    .locator('.evidence-library')
    .getByText('package.png', { exact: true })
    .first()
    .waitFor()
  check(
    'manifest public request never auto-publishes',
    !(await page
      .getByLabel('Published (visible on public site)', { exact: true })
      .isChecked()),
  )
  check(
    'structured CVSS metadata retained',
    (await page.getByLabel('CVSS SCORE', { exact: true }).inputValue()) ===
      '7.5',
  )
  await page
    .locator('.evidence-library li')
    .filter({ has: page.getByText('package.png', { exact: true }) })
    .first()
    .getByRole('button', { name: 'Review for public copy' })
    .click()
  await page.locator('.evidence-public-review input[type=checkbox]').check()
  await page
    .getByRole('button', { name: 'Create public copy', exact: true })
    .click()
  await page.getByText('Public PNG copy created.', { exact: false }).waitFor()
  check(
    'package relative reference mapped to reviewed stored image',
    !(await page.locator('#writeup-report').inputValue()).includes(
      'evidence/package.png',
    ),
  )
  await page.getByRole('button', { name: 'Save draft', exact: true }).click()
  await page.waitForURL(base + '/qa-admin')
  const saved = await (await api.get('/api/writeups/' + record.id)).json()
  check(
    'report metadata and asset selection persist in PostgreSQL',
    saved.title === 'QA imported package' &&
      Number(saved.cvss_score) === 7.5 &&
      saved.evidence_ids.length >= 4 &&
      (saved.report_markdown.match(/https:\/\/[^\s)]+/g) || []).some(
        (value) => new URL(value).origin === 'https://res.cloudinary.com',
      ),
  )
  check(
    'unpublished report remains hidden after import',
    (await anon.get('/api/writeups/' + record.id)).status() === 404,
  )
  const published = await api.patch('/api/writeups/' + record.id, {
    data: {
      published: true,
      security_reviewed: true,
      sensitive_details_reviewed: true,
    },
  })
  check('reviewed report can publish', published.ok())
  const pub = await (await anon.get('/api/writeups/' + record.id)).json()
  check(
    'public JSON excludes private asset IDs',
    pub.published === true && !('evidence_ids' in pub),
  )
  check(
    'public Markdown uses public copy only',
    !JSON.stringify(pub).includes('neon/originals'),
  )
  await page.goto(base + '/writeups/' + saved.slug)
  check(
    'published Markdown report renders',
    await page
      .getByRole('heading', { name: 'ZIP report', exact: false })
      .isVisible(),
  )
  const noteResponse = await api.post('/api/admin/notes/create', {
    data: {
      title: 'QA evidence note ' + Date.now(),
      note_date: '2026-10-23',
      category: 'Security',
      content:
        '## Note\n\n<script>alert(1)</script>\n\n[x](javascript:alert(1))',
      published: false,
    },
  })
  check('manual note creation retained', noteResponse.status() === 201)
  const note = await noteResponse.json()
  ids.push(['/api/notes/', note.id])
  check(
    'unpublished note detail is private',
    (await anon.get('/api/notes/' + note.id)).status() === 404,
  )
  await page.goto(base + '/qa-admin/notes/edit/' + note.id)
  check(
    'notes retain editor and evidence controls',
    (await page
      .getByRole('heading', { name: 'Evidence & report imports' })
      .isVisible()) && (await page.locator('#note-content').count()) === 1,
  )
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  fs.writeFileSync(
    'docs/qa/evidence/axe.json',
    JSON.stringify(axe.violations, null, 2),
  )
  check('notes evidence form accessibility scan', axe.violations.length === 0)
  fs.mkdirSync('.impeccable/review/evidence', { recursive: true })
  await page.screenshot({
    path: '.impeccable/review/evidence/desktop.png',
    fullPage: true,
  })
  await page.setViewportSize({ width: 390, height: 844 })
  check(
    'mobile editor has no horizontal overflow',
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  )
  await page.screenshot({
    path: '.impeccable/review/evidence/mobile.png',
    fullPage: true,
  })
  await page.goto(base + '/')
  check(
    'certifications and research cards remain visible',
    (await page.locator('.certification').count()) === 3 &&
      (await page.locator('.research-card').count()) >= 3,
  )
  check(
    'all direct uploads use authenticated delivery',
    directParametersValid && cloudUploads >= 5,
  )
  check('no browser runtime errors', errors.length === 0)
  await browser.close()
  for (const [route, id] of ids) await api.delete(route + id)
  fs.writeFileSync(
    'docs/qa/evidence/integration.json',
    JSON.stringify(
      {
        provider: 'Mock Cloudinary; real PostgreSQL and browser',
        checks,
        errors,
      },
      null,
      2,
    ),
  )
  await api.dispose()
  await anon.dispose()
  await malicious.dispose()
  console.log(`${checks.length} integration checks passed`)
})().catch((error) => {
  fs.writeFileSync(
    'docs/qa/evidence/integration.json',
    JSON.stringify({ checks, error: error.message }, null, 2),
  )
  console.error(error)
  process.exit(1)
})
