# Single-administrator MFA

TOTP was explicitly approved by the owner and is implemented as a bounded addition to existing sessions,not an identity-provider migration. [OWASP MFA guidance](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html) informs factor/recovery design. TOTP is phishable; origin-bound passkeys are a stronger future option. An external identity provider would add enrollment/recovery/service dependencies and has not been authorised. No claim of phishing-resistant authentication.

## Trusted enrollment and release configuration

1. Apply migration009 with reviewed migration credentials; grant runtime SELECT/INSERT/UPDATE/DELETE on admin_mfa_uses. Existing008 reports grant remains required. Never rewrite earlier ledger entries.
2. In an unrecorded trusted local terminal, run `node scripts/security/enrol-totp.cjs --generate`. The helper refuses piped/noninteractive output. It prints a fresh160-bit seed,enrollment URI,ten128-bit recovery codes and their SHA256 hashes. **Do not run it in chat,CI,recorded terminals or redirect it to logs.** Automated tests use public synthetic fixtures; enroll actual factors only in a trusted terminal.
3. Enrol the URI/key in the owner's authenticator using SHA1/6digits/30seconds. Store ADMIN_TOTP_SECRET in the hosting secret manager,ADMIN_RECOVERY_CODE_HASHES as the comma-separated hashes,and originals offline. Set ADMIN_MFA_REQUIRED=true before exposing staging administration with real credentials. Provision factors/settings atomically,then verify a real device login and recovery in authorised staging. No network enrollment/reset endpoint or public seed QR service exists.
4. The defaultfalse flag is only backwards-compatible development. A configured seed always requires MFA; required=true with absent/invalid seed fails closed503. Production/staging readiness requires required=true,valid enrollment and an owner-tested recovery path. Do not treat the feature's presence as actual enrollment.

## Implemented controls

Password and factor must validate before a session is issued. OTPAuth9.6.0 implements RFC6238; one neighbouring30-second step allowed in either direction. DB uniqueness rejects reused counter proofs across instances; concurrent recovery use permits one winner. Proof consumption,old-session revocation and new-session issuance share one transaction,so failed issuance does not burn a recovery code. Proofs are HMAC digests,not raw codes,seeds or reusable bearer sessions. Password/MFA/config changes participate in credential-version invalidation; old sessions are rejected. Rate limiting remains the same fail-closed5authentication attempts/15minutes policy,not a separate unlimited factor endpoint.

Current credential-set recovery hashes are consumed once. Rotate seed **and recovery codes together** on factor reset; do not reuse a previous code set. Environment changes require privileged hosting access/redeployment. A stolen password alone cannot enrol or reset MFA through the application. Factor resets and recovery are owner operations; avoid lockout by testing offline recovery before release. Keep clocks synchronised; do not widen the window to hide clock faults.

## Lifecycle and recovery

Bounded maintenance prunes only TOTP proof rows older than2days; active/recent proofs and spent recovery records remain. Old credential-set recovery state may be pruned only after an explicit reviewed reset,never automatically as an expiry shortcut. Backups include proof state: restoring an old backup can resurrect spent recovery state. Before re-exposing any restored environment,rotate session secret and factor/recovery configuration,expire restored sessions and reconcile privacy deletions. Verify actual enrollment and recovery before exposure.

No passwords,seeds,codes or hashes are returned to the browser. Login props expose only MFA-enabled status. Bundle-marker/import guards include the new server modules. .env.example is blank; never commit a generated enrollment configuration.
