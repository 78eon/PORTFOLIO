/* Read-only browser verification. Uses the isolated QA fixtures described in
 * README.md. Start a production preview on :3100 before running. */
const { chromium } = require('playwright')
const { AxeBuilder } = require('@axe-core/playwright')
const fs = require('node:fs')
const base = process.env.QA_BASE_URL || 'http://localhost:3100'
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname))
  throw Error('Local QA only')
const output = 'docs/qa/editorial'
const captures = '.impeccable/review/editorial'
const sceneChunks = fs
  .readdirSync('.next/static/chunks')
  .filter(
    (file) =>
      file.endsWith('.js') &&
      fs
        .readFileSync('.next/static/chunks/' + file, 'utf8')
        .includes('WebGL2 unavailable'),
  )
if (!sceneChunks.length)
  throw Error('Scene chunk not found for resource isolation check')
const checks = [],
  errors = [],
  audits = [],
  metrics = []
function check(name, value) {
  checks.push({ name, passed: !!value })
  if (!value) throw Error(name)
}
;(async () => {
  fs.mkdirSync(output, { recursive: true })
  fs.mkdirSync(captures, { recursive: true })
  const browser = await chromium.launch()
  const routes = [
    ['home', '/'],
    ['lab', '/lab'],
    ['notes', '/notes'],
    ['note', '/notes/qa-protocols'],
    ['writeup', '/writeups/qa-request-boundaries'],
    ['privacy', '/privacy'],
  ]
  for (const width of [1440, 768, 390, 320]) {
    const context = await browser.newContext({
      viewport: { width, height: 1000 },
    })
    await context.addInitScript(() =>
      localStorage.setItem('cookie_consent', 'declined'),
    )
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push(e.message))
    for (const [name, route] of routes) {
      console.log(`Checking ${name} ${width}`)
      const response = await page.goto(base + route, {
        waitUntil: 'load',
      })
      await page.evaluate(() => document.fonts.ready)
      check(`${name} ${width}: HTTP 200`, response.status() === 200)
      check(
        `${name} ${width}: no page overflow`,
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      )
      check(
        `${name} ${width}: one main and h1`,
        (await page.locator('main').count()) === 1 &&
          (await page.locator('h1').count()) === 1,
      )
      if (width !== 320) {
        await page.screenshot({
          path: `${captures}/after-${name}-${width}.png`,
          fullPage: true,
          animations: 'disabled',
        })
        if (name === 'home')
          await page.screenshot({
            path: `${captures}/after-${width}-top.png`,
            animations: 'disabled',
          })
      }
      if (width === 1440 || width === 390) {
        const axe = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
          .analyze()
        audits.push({
          route,
          width,
          violations: axe.violations.map((v) => ({
            id: v.id,
            targets: v.nodes.map((n) => n.target),
          })),
        })
        check(
          `${name} ${width}: zero axe violations`,
          axe.violations.length === 0,
        )
      }
      if (name === 'home') {
        const result = await page.evaluate(
          (sceneChunks) => ({
            width: innerWidth,
            researchY: document
              .querySelector('#featured')
              .getBoundingClientRect().top,
            canvases: document.querySelectorAll('canvas').length,
            optionalSceneLoaded: performance
              .getEntriesByType('resource')
              .some((r) => sceneChunks.some((file) => r.name.includes(file))),
            fontStatus: document.fonts.status,
          }),
          sceneChunks,
        )
        metrics.push(result)
        check(
          `homepage ${width}: research before 700px`,
          result.researchY < 700,
        )
        check(`homepage ${width}: no canvas`, result.canvases === 0)
        check(
          `homepage ${width}: optional scene chunk absent`,
          !result.optionalSceneLoaded,
        )
      }
      if (name === 'lab') {
        check(
          `lab ${width}: 3D requires explicit action`,
          (await page.locator('.cyber-scene').count()) === 0,
        )
        const structures = []
        for (const button of await page
          .locator('.cyber-domains > button')
          .all()) {
          await button.click()
          structures.push(
            await page.locator('.cyber-fallback').getAttribute('data-diagram'),
          )
          await page.locator('.cyber-node-button').last().click()
          check(
            `lab ${width}: ${structures.at(-1)} selection`,
            (await page
              .locator('.cyber-node-button')
              .last()
              .getAttribute('aria-pressed')) === 'true',
          )
        }
        check(
          `lab ${width}: seven distinct diagrams`,
          new Set(structures).size === 7,
        )
      }
    }
    await page.goto(base + '/', { waitUntil: 'load' })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    check(
      `reduced motion ${width}`,
      await page
        .locator('.folio-masthead')
        .evaluate((el) => getComputedStyle(el).animationName === 'none'),
    )
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    if (width === 1440) {
      await page.route('**/next.svg', (r) => r.abort())
      await page.reload({ waitUntil: 'load' })
      check(
        'broken evidence image retains investigation',
        await page.locator('.feature-copy h3').isVisible(),
      )
      await page
        .locator('.folio-investigation figure')
        .waitFor({ state: 'detached' })
      check(
        'broken image removes empty figure',
        (await page.locator('.folio-investigation figure').count()) === 0,
      )
      await page.unroute('**/next.svg')
      await page.evaluate(() => {
        const title = document.querySelector('.feature-copy h3 a')
        title.textContent =
          'A deliberately long investigation title: examining authorization boundaries, evidence relationships and failure conditions across multiple application layers'
        document.querySelector('.folio-masthead').style.fontFamily =
          'sans-serif'
      })
      check(
        'long title and unavailable display font remain contained',
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      )
      await page.screenshot({
        path: `${captures}/stress-1440.png`,
        fullPage: true,
        animations: 'disabled',
      })
    }
    await context.close()
  }
  const nojs = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 1000 },
  })
  const np = await nojs.newPage()
  await np.goto(base + '/')
  check(
    'no-JS published research readable',
    await np.locator('.feature-copy h3').isVisible(),
  )
  await nojs.close()
  const fresh = await browser.newContext({
    viewport: { width: 390, height: 1000 },
  })
  const cp = await fresh.newPage()
  await cp.goto(base + '/')
  await cp.getByRole('button', { name: 'Decline', exact: true }).waitFor()
  const cookieAxe = await new AxeBuilder({ page: cp })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
  check(
    'cookie visible: zero axe violations',
    cookieAxe.violations.length === 0,
  )
  await cp.getByRole('button', { name: 'Decline', exact: true }).click()
  check(
    'cookie preference stored',
    (await cp.evaluate(() => localStorage.getItem('cookie_consent'))) ===
      'declined',
  )
  await fresh.close()
  check('no browser exceptions', errors.length === 0)
  fs.writeFileSync(
    `${output}/editorial-checks.json`,
    JSON.stringify({ checks, errors, audits, metrics }, null, 2),
  )
  await browser.close()
  console.log(`${checks.length} checks passed`)
})().catch((error) => {
  fs.writeFileSync(
    `${output}/editorial-checks.json`,
    JSON.stringify(
      { checks, errors, audits, metrics, error: error.message },
      null,
      2,
    ),
  )
  console.error(error)
  process.exit(1)
})
