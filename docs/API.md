# API contracts

Routes are implemented under pages/api. Public GET collections/details expose published
labs/notes and independently approved public report fields only; drafts require
administrative APIs. Public search is bounded and excludes private content.

Authentication: POST /api/auth/check accepts password and, when configured, otp or
recovery_code (never both). POST /api/auth/logout revokes the session; There is no public session-inspection endpoint. Never log request credentials.

Writeups/notes/certifications/tags retain their existing collection and identifier routes.
Administrative report CRUD uses /api/admin/reports and /api/admin/reports/[id]; public
report GET uses /api/reports and /api/reports/[id]. Inspect method declarations and shared
schemas for exact optional fields. Report PATCH requires revision; narrow withdrawal
accepts revision and published:false. Findings/public sections are bounded structured JSON.

All mutations validate authentication where required, same-origin/media, UUIDs, closed
request properties and bounded types/URLs. Contact is public submit-only; upload is admin-only.
Success contracts remain endpoint-specific. Errors use safe error messages/status codes:
400invalid,401unauthenticated,403forbidden,404missing,405method,409conflict,413size,
415media,429throttled,500unexpected,503dependency unavailable. Correlation identifiers
assist troubleshooting without exposing SQL/stacks or credentials.
