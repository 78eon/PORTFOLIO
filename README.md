# NEON — Security Labs, Assessments & Field Notes

A personal cybersecurity laboratory, assessment reporting workspace and technical
knowledge base. Next.js Pages Router, React and PostgreSQL.
Dark editorial screens and a separate light report-print layout.

Features include lab and note publishing, structured assessment/audit reports,
private working reports and separately authored public editions, authenticated
previews, explicit publication/withdrawal, bounded public search, contact management
and a24-specimen educational ecosystem field guide.
No sample client engagements, professional achievements or production content are seeded.

## Local setup

Use Node24, PostgreSQL17 client/server tools, OpenSSL and a non-root Linux account.

```sh
npm ci
cp .env.example .env.local
```

Fill only local development settings; never commit that file. See
[database setup](docs/DATABASE.md), [configuration](docs/ENVIRONMENT.md) and
[testing](docs/TESTING.md). Docker Compose expects .env.development.local (copy the template there when using Compose)
and provides a disposable neon_dev database;
its setup credentials must never be used in hosted environments.
Run `npm run dev` after completing local setup. Production builds use
`npm run build` (Webpack); do not substitute another bundler without CSP validation.

## Documentation

- [Architecture](docs/ARCHITECTURE.md) and [API](docs/API.md)
- [Publishing guide](docs/ADMINISTRATOR_GUIDE.md)
- [Deployment](docs/DEPLOYMENT.md) and [operations](docs/OPERATIONS.md)
- [CI](docs/CI_CD.md), [security](SECURITY.md) and [contributing](CONTRIBUTING.md)
- [Product](PRODUCT.md), [design](DESIGN.md) and [security boundaries](docs/security/OVERVIEW.md)

Hosted/provider controls require separate verification. This source release is not
a production-readiness certification or approval to store confidential client data.
Report images/private client-document uploads are unsupported. Exported/downloaded
copies cannot be recalled. Software and artwork are distributed without a project-level reuse licence; see [distribution notice](LICENSING.md).
