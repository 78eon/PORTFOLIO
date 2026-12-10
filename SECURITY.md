# Security

Do not test the deployed website or third-party services without explicit approval.
Run security regression tests only against the disposable infrastructure in TESTING.md.
Never include passwords, session tokens, credentials, personal data or private reports
in issues, screenshots or logs. Use the repository owner's privately agreed reporting
channel; if no private channel is available, request one without disclosing exploit details.

The application uses hashed credentials, revocable database sessions, optional-configured
TOTP (required for exposed administration), origin checks, bounded validation, scoped
fail-closed throttles, sanitised Markdown, parameterised SQL and explicit public projections.
These controls do not establish vulnerability-free status. Review dependency alerts,
provider configuration, deployment access and backups before hosting.

See docs/security/OVERVIEW.md and docs/security/MFA.md. No confidential client storage
approval is implied. Do not upload client evidence to public media URLs.
