-- Database-level security & integrity hardening for PostgreSQL
-- Apply after Prisma initial migration via:
--   npx prisma db execute --file prisma/sql/hardening.sql

-- 1. Enforce that every ConfidentialAccessGrant targets either a User or a Role
ALTER TABLE "ConfidentialAccessGrant"
  DROP CONSTRAINT IF EXISTS chk_confidential_grant_target;

ALTER TABLE "ConfidentialAccessGrant"
  ADD CONSTRAINT chk_confidential_grant_target
  CHECK ("granteeUserId" IS NOT NULL OR "granteeRoleId" IS NOT NULL);

-- 2. Enforce append-only immutability on ActivityLog (blocks UPDATE and DELETE at DB level)
CREATE OR REPLACE FUNCTION prevent_activity_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'ActivityLog is append-only: % operations are forbidden', TG_OP;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_activity_log_immutable ON "ActivityLog";

CREATE TRIGGER trg_activity_log_immutable
  BEFORE UPDATE OR DELETE ON "ActivityLog"
  FOR EACH ROW
  EXECUTE FUNCTION prevent_activity_log_mutation();

-- 3. Enable trigram extension for fast permission-scoped ILIKE search
CREATE EXTENSION IF NOT EXISTS pg_trgm;
