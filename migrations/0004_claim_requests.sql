-- A retried claim must never spend twice (docs/HANDOFF.md milestone 3). The client sends a random
-- request id with each claim; a repeat of the same id is a no-op.

ALTER TABLE claims ADD COLUMN request_id TEXT;
CREATE UNIQUE INDEX claims_request ON claims (request_id) WHERE request_id IS NOT NULL;
