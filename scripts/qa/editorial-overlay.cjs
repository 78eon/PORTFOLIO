const { chromium } = require('playwright')
const { AxeBuilder } = require('@axe-core/playwright')
const fs = require('fs')
;(async () => {
  const browser = await chromium.launch()
  const checks = []
  for (const width of [1440, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 1000 },
    })
    const page = await context.newPage()
    await page.addInitScript(() =>
      localStorage.setItem('cookie_consent', 'declined'),
    )
    await page.goto('http://localhost:3100/writeups/qa-request-boundaries', {
      waitUntil: 'load',
    })
    const button = page.getByRole('button', {
      name: 'Expand QA evidence image',
    })
    await button.click()
    await page.getByRole('dialog').waitFor()
    const scan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze()
    checks.push({
      name: `Open lightbox axe ${width}`,
      passed: scan.violations.length === 0,
      violations: scan.violations.map((v) => ({
        id: v.id,
        targets: v.nodes.map((n) => n.target),
      })),
    })
    await page.screenshot({
      path: `.impeccable/review/editorial/after-lightbox-${width}.png`,
      fullPage: true,
    })
    await page.keyboard.press('Escape')
    checks.push({
      name: `Escape closes dialog ${width}`,
      passed: !(await page.getByRole('dialog').isVisible()),
    })
    checks.push({
      name: `Focus restored ${width}`,
      passed: await button.evaluate((e) => document.activeElement === e),
    })
    await context.close()
  }
  fs.writeFileSync(
    'docs/qa/editorial/overlay-checks.json',
    JSON.stringify(checks, null, 2),
  )
  console.log(checks)
  await browser.close()
  if (checks.some((c) => !c.passed)) process.exit(1)
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
