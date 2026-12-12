# Architecture

Next.js Pages Router/React/JavaScript with one PostgreSQL runtime pool. Production
uses Webpack. No ORM, microservices or additional runtime infrastructure is required.

Public DB-backed pages use request-time published-only reads, explicit projections,
no-store responses and controlled503 failures. Private report fields never belong in
public props; public editions are independently authored. Static assets remain cacheable.

API boundaries live in lib/api: method/media/body/query validation, shared session/origin
controls and sanitised errors. server/ repositories use parameterised SQL and existing
transaction clients; report revisions/row locks protect concurrent edits. Shared
lib/content and lib/reports contracts are client-safe; DB/auth/storage modules are server-only.
Import and browser-bundle checks enforce those boundaries.

Markdown uses maintained parsing/sanitising libraries, no raw HTML and safe URLs.
Storage uses bounded decoding and verified provider responses; provider ACLs need
separate review. Structured logs omit sensitive bodies/tokens. The previous interactive
knowledge graph is retired; the static ecosystem field guide remains available.


The optional ecosystem contract is client-safe under lib/ecosystem. The field guide and
24 statically generated specimen permalinks use trusted static SVG assets; related work
is fetched through bounded published-only search. Public report projections expose only
the independently selected public classification array. Empty selections add no specimen
region. See [ECOSYSTEM.md](ECOSYSTEM.md) and [ECOSYSTEM_MIGRATION.md](ECOSYSTEM_MIGRATION.md).
