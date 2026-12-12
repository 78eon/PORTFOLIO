# Continuous assurance

CI runs on pull requests and main/security branch pushes plus the exact
release/neon-public-v1 and release/neon-public-v1-0 branches; security assurance adds scheduled
checks and CodeQL security-extended analysis. Extended browser/recovery QA runs by manual
dispatch, schedule and selected main changes. After separately approved publication,
the exact release branch push starts fast CI and security/CodeQL without a PR or main
merge. Other release branches are not newly enabled. Hosted execution remains unverified.
No workflow deploys the application; hosting Git integration may act independently.

Actions are SHA-pinned, repository permissions read-only by default, privileged PR events
avoided, checkout credentials not persisted. Only CodeQL grants security-events write.
Jobs use synthetic owned databases, no production secrets. Poppler supports actual PDF checks.
Artifacts are reconstructed through scripts/qa/artifacts.cjs closed schemas; no raw logs,
cookies, request bodies, private PDFs, TLS material or dumps upload. Retention is seven days.
Runtime SBOM excludes local/author metadata. Review findings before publishing artifacts.

Block lint/build/test/auth/publication/migration/secret failures and high/critical dependency
or CodeQL findings; triage other findings visibly. Never suppress genuine findings merely
for green status. Dependency updates require review/full applicable QA, no auto-merge.
Actual hosted results and branch-protection settings must be verified by the owner.
