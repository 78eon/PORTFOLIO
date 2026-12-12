# Reproducible local QA

Requirements: Node24, non-root Linux, PostgreSQL17 server/client tools, OpenSSL,
Playwright Chromium and Poppler pdftotext/pdfinfo (Debian/Ubuntu: poppler-utils).
QA_PG_BIN may identify the installed PostgreSQL binary directory. No machine-specific
temporary database, TLS file, browser executable or internal report is required.

```sh
npm ci
npm run qa:tools
npx --no-install playwright install --with-deps chromium
QA_VISUAL_PHASE=after npm run test:all
npm run test:assurance
npm run test:secrets -- --history
npm run security:audit
.qa/tools/actionlint -shellcheck= -pyflakes=
```

The runner owns loopback PostgreSQL/TLS/server/browser fixtures, verifies an instance
marker before mutations, serialises conflicting suites and stops services on exit.
Use synthetic data only. Never point tests at production or bypass isolation guards.
Do not run dependency installs concurrently with builds/tests.

Commands: test:unit, test:models, test:security, test:api, test:storage, test:csp,
test:operations, test:migrations, test:e2e, test:accessibility,
test:architecture, test:forms and test:design. qa:fast handles backend/build;
qa:extended handles browser/recovery. test:all shares setup/build and includes both.
QA_VISUAL_PHASE=after adds six-width visual/print tests. All failures are nonzero.

Results/private diagnostics/captures live under ignored .qa; historical optional suites
may write ignored docs/qa output. None requires historical QA evidence as input.
Scanners are pinned/checksummed; Linux x64 tools are supplied by qa:tools. Native
Windows orchestration is unsupported; use a Linux environment.
Automated axe/programmed keyboard checks do not establish full WCAG conformance;
interactive screen-reader/browser UI zoom and hosting verification remain separate.


Ecosystem coverage is defined in scripts/evidence-tests/ecosystem.mjs and
ecosystem-persistence.mjs, scripts/qa/ecosystem-browser.cjs and the existing migration,
operations and report security suites. Review registry/provenance integrity, unknown/empty
rendering, selector keyboard behaviour, 24 static permalinks, synthetic save/reopen,
independent public projection, published-only related search and monochrome printing.
Migration 010 fixtures use disposable PostgreSQL only, including tracked009 upgrades,
fresh 11-entry ledgers and rollback/invalid-array cases. Consult the actual runner output
for execution status; these coverage descriptions do not certify a completed run or hosted
migration. See [ECOSYSTEM_MIGRATION.md](ECOSYSTEM_MIGRATION.md).

The retired graph has no WebGL test command. `test:all` verifies graph absence, the
legacy `/lab` redirect and the available static ecosystem guide instead. Actual browser
zoom and screen-reader acceptance remain manual; do not label them passed from axe.

The previous-public-application rollback check reads its pinned public ancestor from Git
history and runs those exact modules against owned schema010. Use a full clone; CI checks
out full history. It does not depend on private branches, documents or external fixtures.
