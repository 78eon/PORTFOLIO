# Reproducible security tests

Use the checked-in dependencies and the owned disposable QA runner.

```sh
npm ci
npx --no-install playwright install chromium
npm run test:all
```

Set QA_PG_BIN to an installed PostgreSQL17 or18 binary directory if pg_config selects
the wrong installation. Run as a non-root user with OpenSSL and Poppler available.
Do not point tests at hosted databases or override the ownership checks. Suites create
synthetic fixtures and clean up their resources. See [testing instructions](../../docs/TESTING.md).
Raw evidence and credentials stay in ignored `.qa/`, never in the public source tree.
The knowledge graph is retired; the current pipeline tests its absence and the field guide.
