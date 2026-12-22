-- Rate limiting for sign-in (docs/SPEC.md section 7, SPEC-REVIEW item 13). A D1 table, because
-- Cloudflare's docs don't say whether the Rate Limiting binding is on the free plan.
-- bucket = SHA-256 of the client IP, plus the minute. IPs are never stored in the clear.

CREATE TABLE rate_limits (
  bucket     TEXT PRIMARY KEY,
  count      INTEGER NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX rate_limits_expiry ON rate_limits (expires_at);
