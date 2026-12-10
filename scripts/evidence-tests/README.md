# Current execution status (Session05)

Use the repository lockfile and npm commands in docs/TESTING.md / docs/CI_CD.md. The instructions below are historical fixture documentation, not current setup commands. Modern API/storage/CSP/browser/operations tests run through owned infrastructure; legacy suites are preserved but not CI gates until their larger fixture/provider contract is migrated. Mutating legacy entry points now require live owned database proof and explicit owned port3100, not QA flags alone. No production use.

---

# Evidence QA

Run only against a disposable local PostgreSQL database and local server. The tests submit contact forms and create/update/delete their own content records. They do not delete evidence objects. Cloudinary behavior is mocked; no live account credentials or provider writes are used.

External runners (not application dependencies):

```sh
npm install --prefix /tmp/neon-qa playwright @axe-core/playwright tsx
/tmp/neon-qa/node_modules/.bin/playwright install chromium
NODE_PATH=/tmp/neon-qa/node_modules /tmp/neon-qa/node_modules/.bin/tsx --test scripts/evidence-tests/unit.mjs
```

The baseline portfolio fixtures described in [the existing QA guide](../qa/README.md) are needed for broad regression checks. Apply migration 004 to that disposable database. Use its trusted TLS certificate with production-mode builds; `lib/db.js` correctly keeps certificate verification enabled. Build with a reachable test `DATABASE_URL` and `ADMIN_PATH=qa-admin`.

Start a local **mock-provider** production preview. The following uses intentionally fake Cloudinary identifiers, not credentials:

```sh
EVIDENCE_QA_PROVIDER=1 \
CLOUDINARY_CLOUD_NAME=qa-cloud \
CLOUDINARY_API_KEY=qa-key \
CLOUDINARY_API_SECRET=qa-fake-secret \
NODE_OPTIONS='--require ./scripts/evidence-tests/mock-cloudinary.cjs' \
ADMIN_PATH=qa-admin \
ADMIN_PASSWORD='<disposable-password>' \
npm run start -- --port 3100
```

Set the isolated `DATABASE_URL` and `NODE_EXTRA_CA_CERTS` in this terminal as needed. Never set the mock `NODE_OPTIONS` or QA flag in a deployment. The preloader guards its mode and replaces Cloudinary SDK resource/upload calls and private downloads with local fixtures under `/tmp/evidence-provider`. Browser tests intercept multipart upload requests and populate these fixtures. No application endpoint includes a mock-provider bypass.

Run serially; reset only the disposable fixture's limiter rows between suites when repeating tests. The existing rate limiter shares an IP bucket across login/contact, so repeated QA attempts can intentionally exhaust it.

```sh
QA_DISPOSABLE=1 QA_PASSWORD='<disposable-password>' NODE_PATH=/tmp/neon-qa/node_modules node scripts/evidence-tests/integration.cjs
QA_DISPOSABLE=1 QA_PASSWORD='<disposable-password>' NODE_PATH=/tmp/neon-qa/node_modules node scripts/evidence-tests/interactions.cjs
```

Integration covers a valid screenshot larger than 4.5 MB, actual multipart transport, ticket completion and verification retry without resending bytes, cancellations, imports, related database records, publication/privacy rules and focus transitions. Interaction tests cover JPEG/WebP, paste/drop, directory/multiple images, unsafe archives, private supporting artifacts, stored Markdown safety, accessibility and responsive widths. Unit tests cover parser/path/archive/checksum and auth/storage contracts; provider SDK calls are stubbed there too.

The existing `scripts/qa` admin/portfolio/accessibility/timezone/WebGL suites were rerun after the Next.js security update. They require the original fixtures and generate older-path JSON files; this task copies their final evidence into `docs/qa/evidence/` and leaves prior WebGL revision evidence unchanged. See [full results](../../docs/EVIDENCE_VALIDATION.md).

Before release, separately exercise a real staging Cloudinary environment: upload PNG/JPEG/WebP and a private text artifact, verify checksum registration, confirm unsigned originals and transformations cannot be accessed, inspect the public PNG's metadata, exercise the backdated signature's five-minute expiry, and verify the raw attachment's one-minute download link. These provider/account assertions are not proven by mocks. No automated test here uses production content or access credentials.
