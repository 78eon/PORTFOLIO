const qaState = require('../qa/environment.cjs').verify()
const providerRoot = require('../qa/private-files.cjs').privateDirectory(qaState.state, 'evidence-provider')
if(new URL(process.env.QA_BASE_URL).port!=='3100')throw Error('Legacy suite requires owned QA_PORT=3100 fixture server; not part of current CI')
if (process.env.QA_DISPOSABLE !== '1' || !process.env.QA_PASSWORD)
  throw Error('Disposable QA server required')
const { chromium, request } = require('playwright'),
  { AxeBuilder } = require('@axe-core/playwright'),
  { zipSync, strToU8 } = require('fflate'),
  fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto')
const base = 'http://localhost:3100',
  checks = [],
  run = Date.now()
function ok(name, value) {
  checks.push({ name, passed: !!value })
  console.log(value ? 'PASS' : 'FAIL', name)
  if (!value) throw Error(name)
}
;(async () => {
  const api = await request.newContext({
    baseURL: base,
    extraHTTPHeaders: { Origin: base },
  })
  ok(
    'fresh admin login',
    (
      await api.post('/api/auth/check', {
        data: { password: process.env.QA_PASSWORD },
      })
    ).ok(),
  )
  const browser = await chromium.launch()
  const context = await browser.newContext({
    storageState: await api.storageState(),
    viewport: { width: 1440, height: 1000 },
  })
  await context.addInitScript(() =>
    localStorage.setItem('cookie_consent', 'declined'),
  )
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await context.route('https://api.cloudinary.com/**', async (route) => {
    const req = route.request()
    if (req.url().includes('/download?')) {
      const u = new URL(req.url())
      const file = JSON.parse(
        fs.readFileSync(
          path.join(
            providerRoot,
            crypto
              .createHash('sha256')
              .update(u.searchParams.get('public_id'))
              .digest('hex') + '.json',
          ),
          'utf8',
        ),
      )
      return route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: Buffer.from(file.base64, 'base64'),
      })
    }
    const form = await new Request('http://localhost', {
      method: 'POST',
      headers: { 'content-type': req.headers()['content-type'] },
      body: req.postDataBuffer(),
    }).formData()
    const file = form.get('file')
    // Shared provider fixtures live only inside this owned private QA run.
    fs.writeFileSync(
      path.join(
        providerRoot,
        crypto
          .createHash('sha256')
          .update(form.get('public_id'))
          .digest('hex') + '.json',
      ),
      JSON.stringify({
        base64: Buffer.from(await file.arrayBuffer()).toString('base64'),
        format:
          file.type === 'image/jpeg'
            ? 'jpg'
            : file.type === 'image/webp'
              ? 'webp'
              : file.type === 'image/png'
                ? 'png'
                : undefined,
      }),
      { mode: 0o600, flag: 'wx' },
    )
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '{}',
    })
  })
  await page.goto(base + '/qa-admin/new')
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 8
    c.height = 8
    const x = c.getContext('2d')
    x.fillStyle = '#a4f4c4'
    x.fillRect(0, 0, 8, 8)
    return c.toDataURL('image/png').split(',')[1]
  })
  const variants = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 8
    c.height = 8
    return {
      jpg: c.toDataURL('image/jpeg').split(',')[1],
      webp: c.toDataURL('image/webp').split(',')[1],
    }
  })
  const input = page.locator('input[type=file][accept*=".png"]')
  for (const [ext, base64] of Object.entries(variants)) {
    const name = `qa-format-${run}.${ext}`
    await input.setInputFiles({
      name,
      mimeType: ext === 'jpg' ? 'image/jpeg' : 'image/webp',
      buffer: Buffer.from(base64, 'base64'),
    })
    await page
      .locator('.evidence-library')
      .getByText(name, { exact: true })
      .waitFor()
    ok(`${ext} screenshot accepted and verified`, true)
  }
  await page.locator('.evidence-dropzone').evaluate(
    (el, { png, run }) => {
      const dt = new DataTransfer()
      dt.items.add(
        new File(
          [Uint8Array.from(atob(png), (c) => c.charCodeAt(0))],
          `qa-paste-${run}.png`,
          { type: 'image/png' },
        ),
      )
      el.dispatchEvent(
        new ClipboardEvent('paste', { bubbles: true, clipboardData: dt }),
      )
    },
    { png, run },
  )
  await page
    .locator('.evidence-library')
    .getByText(`qa-paste-${run}.png`, { exact: true })
    .waitFor()
  ok('clipboard screenshot upload', true)
  await page.locator('.evidence-dropzone').evaluate(
    (el, { png, run }) => {
      const dt = new DataTransfer()
      dt.items.add(
        new File(
          [Uint8Array.from(atob(png), (c) => c.charCodeAt(0))],
          `qa-drop-${run}.png`,
          { type: 'image/png' },
        ),
      )
      el.dispatchEvent(
        new DragEvent('drop', { bubbles: true, dataTransfer: dt }),
      )
    },
    { png, run },
  )
  await page
    .locator('.evidence-library')
    .getByText(`qa-drop-${run}.png`, { exact: true })
    .waitFor()
  ok('drag-and-drop screenshot upload', true)
  const directory = fs.mkdtempSync(path.join(qaState.state, 'evidence-directory-'))
  fs.mkdirSync(directory + '/evidence', { recursive: true })
  fs.writeFileSync(
    directory + '/report.md',
    '## Directory report\n\n![a](evidence/a.png)\n\n![b](evidence/b.png)',
  )
  fs.writeFileSync(directory + '/evidence/a.png', Buffer.from(png, 'base64'))
  fs.writeFileSync(directory + '/evidence/b.png', Buffer.from(png, 'base64'))
  fs.writeFileSync(
    directory + '/manifest.json',
    JSON.stringify({
      version: 1,
      metadata: { title: 'Directory QA', category: 'Web' },
      evidence: [{ path: 'evidence/a.png', classification: 'public' }],
    }),
  )
  await page.locator('input[webkitdirectory]').setInputFiles(directory)
  await page
    .getByRole('heading', { name: 'Review import', exact: true })
    .waitFor()
  ok(
    'directory package preview lists multiple images',
    await page
      .locator('.evidence-import-preview')
      .getByText('2 assets.', { exact: false })
      .isVisible(),
  )
  await page
    .getByRole('button', {
      name: 'Import as draft & upload private originals',
      exact: true,
    })
    .click()
  await page
    .locator('.evidence-jobs')
    .getByText('done', { exact: true })
    .last()
    .waitFor()
  await page
    .locator('.evidence-library')
    .getByText('b.png', { exact: true })
    .first()
    .waitFor()
  ok(
    'multi-image import uploads each original privately',
    (await page.getByLabel('TITLE *', { exact: true }).inputValue()) ===
      'Directory QA' &&
      !(await page
        .getByLabel('Published (visible on public site)', { exact: true })
        .isChecked()),
  )
  const traversal = zipSync({
    'report.md': strToU8('x'),
    '../escape.txt': strToU8('x'),
  })
  await page.locator('input[accept^=".zip"]').setInputFiles({
    name: 'unsafe.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from(traversal),
  })
  await page.locator('.evidence-error[role=alert]').waitFor()
  ok(
    'archive traversal error shown in admin',
    /Unsafe/.test(
      await page.locator('.evidence-error[role=alert]').innerText(),
    ),
  )
  const duplicate = zipSync({
    'report.md': strToU8('x'),
    'evidence/A.png': Buffer.from(png, 'base64'),
    'evidence/a.png': Buffer.from(png, 'base64'),
  })
  await page.locator('input[accept^=".zip"]').setInputFiles({
    name: 'duplicate.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from(duplicate),
  })
  await page
    .getByText('Duplicate or case-colliding paths in package', { exact: true })
    .waitFor()
  ok('duplicate filename warning shown before transfer', true)
  await input.setInputFiles({
    name: 'malicious.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg onload="alert(1)"/>'),
  })
  await page
    .getByText(
      'Only PNG, JPEG, WebP, TXT, LOG, JSON and PDF evidence is supported',
      { exact: true },
    )
    .waitFor()
  ok('unsafe media extension rejected in browser', true)
  const rawName = `qa-private-${run}.txt`
  await input.setInputFiles({
    name: rawName,
    mimeType: 'text/plain',
    buffer: Buffer.from('Private QA log'),
  })
  await page
    .locator('.evidence-library')
    .getByText(rawName, { exact: true })
    .waitFor()
  const rawRow = page
    .locator('.evidence-library li')
    .filter({ has: page.getByText(rawName, { exact: true }) })
  ok(
    'supporting artifacts have no public-copy action',
    (await rawRow
      .getByRole('button', { name: 'Review for public copy' })
      .count()) === 0,
  )
  const lib = await (await api.get('/api/admin/evidence')).json()
  const raw = lib.assets.find((a) => a.filename === rawName)
  ok(
    'server rejects public disclosure of raw artifacts',
    (
      await api.post('/api/admin/evidence/' + raw.id, {
        data: { caption: 'QA', reviewed: true },
      })
    ).status() === 400,
  )
  await page
    .locator('.evidence-library-disclosure')
    .evaluate((el) => (el.open = false))
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  fs.writeFileSync(
    'docs/qa/evidence/writeup-axe.json',
    JSON.stringify(axe.violations, null, 2),
  )
  ok('writeup form accessibility scan', axe.violations.length === 0)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({
    path: '.impeccable/review/evidence/editor-top-desktop.png',
  })
  await page.screenshot({
    path: '.impeccable/review/evidence/writeup-desktop.png',
    fullPage: true,
  })
  for (const width of [768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    ok(
      `${width}px writeup form has no horizontal overflow`,
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    )
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({
      path: `.impeccable/review/evidence/editor-top-${width}.png`,
    })
    await page.screenshot({
      path: `.impeccable/review/evidence/writeup-${width}.png`,
      fullPage: true,
    })
  }
  const note = await api.post('/api/admin/notes/create', {
    data: {
      title: 'QA plain note ' + run,
      note_date: '2026-10-23',
      category: 'Security',
      summary: 'QA',
      content:
        '## Safe\n\n<script>window.XSS=true</script>\n\n[x](javascript:alert(1))\n\n|A|B|\n|-|-|\n|1|2|',
      published: true,
      security_reviewed: true,
    },
  })
  ok('unsafe note link blocks publication', note.status() === 400)
  const safeNote = await api.post('/api/admin/notes/create', {
    data: {
      title: 'QA plain note ' + run,
      note_date: '2026-10-23',
      category: 'Security',
      summary: 'QA',
      content:
        '## Safe\n\n<script>window.XSS=true</script>\n\n|A|B|\n|-|-|\n|1|2|',
      published: true,
      security_reviewed: true,
    },
  })
  ok('reviewed note creation works', safeNote.status() === 201)
  const n = await safeNote.json()
  await page.goto(base + '/notes/' + n.slug)
  ok(
    'stored Markdown XSS is inert',
    (await page.evaluate(() => !window.XSS)) &&
      (await page.locator('.prose-note script').count()) === 0 &&
      (await page.locator('.prose-note a[href^="javascript:"]').count()) === 0,
  )
  ok(
    'stored note tables render',
    (await page.locator('.prose-note table').count()) === 1,
  )
  await api.delete('/api/notes/' + n.id)
  ok('no interaction runtime exceptions', errors.length === 0)
  await browser.close()
  await api.dispose()
  fs.writeFileSync(
    'docs/qa/evidence/interactions.json',
    JSON.stringify(
      {
        provider: 'Mock Cloudinary; real browser worker and PostgreSQL',
        checks,
        errors,
      },
      null,
      2,
    ),
  )
  console.log(`${checks.length} interaction checks passed`)
})().catch((e) => {
  fs.writeFileSync(
    'docs/qa/evidence/interactions.json',
    JSON.stringify({ checks, error: e.message }, null, 2),
  )
  console.error(e)
  process.exit(1)
})
