# NEON — The Anatomy of Security

NEON is an independent cybersecurity laboratory, technical knowledge platform and
security reporting workspace. It brings practical labs, Field Notes and structured
assessment reports together in a dark editorial interface with a clean print layout.

The ECOSYSTEM field guide uses 24 original animal illustrations as optional educational
metaphors. They complement conventional security terminology and never replace findings,
evidence or severity classifications.

## Capabilities

- Publish laboratories and technical notes with searchable public archives.
- Author assessments and structured findings in a private Administrative Studio.
- Maintain separate private working reports and explicitly authored public editions.
- Preview, publish, withdraw and print approved content.

## Development

Built with Next.js, React and PostgreSQL. Use Node.js 24.21.0. Local integration tests
also require PostgreSQL 18 server/client tools, OpenSSL and an unprivileged Linux account.

```sh
npm ci
npm run lint
npm run test:unit
npm run test:all
```

The full test runner creates and cleans up its own disposable database and local server.
Playwright browser binaries must be installed with `npx playwright install chromium`;
the extended PDF checks also require Poppler tools. Security assurance tools can be
installed with `npm run qa:tools` on supported Linux systems.

Application runtime configuration is described by [.env.example](.env.example).
Keep actual credentials outside Git. Use `npm run dev` for local development and
`npm run build` for the production Webpack build. Hosted databases require a separately
reviewed migration procedure; the local migration guard must remain enabled.

## Security and distribution

See [SECURITY.md](SECURITY.md) for responsible reporting and [LICENSING.md](LICENSING.md)
for software and artwork terms. Third-party [font notices](public/fonts/FONT-SOURCES.md)
remain applicable. Publication does not grant a project-level reuse licence.

NEON does not claim security certification or approval to store confidential client
assessments. Deployment and provider controls require independent verification.
