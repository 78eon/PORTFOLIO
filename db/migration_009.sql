-- MFA replay/recovery proof ledger. No raw codes or seeds are stored here.
CREATE TABLE admin_mfa_uses (
 credential_version TEXT NOT NULL CHECK (credential_version ~ '^[a-f0-9]{64}$'),
 proof_hash TEXT NOT NULL CHECK (proof_hash ~ '^[a-f0-9]{64}$'),
 kind TEXT NOT NULL CHECK (kind IN ('totp','recovery')),
 used_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY(credential_version,proof_hash)
);
CREATE INDEX admin_mfa_uses_expiry ON admin_mfa_uses(used_at) WHERE kind='totp';
