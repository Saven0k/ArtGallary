CREATE TABLE IF NOT EXISTS announcements (
  id SERIAL PRIMARY KEY,
  kind VARCHAR(16) NOT NULL,
  payload JSONB NOT NULL,
  "parentId" INTEGER REFERENCES announcements(id) ON DELETE CASCADE,
  "userId" INTEGER REFERENCES users(id) ON DELETE CASCADE,
  active BOOLEAN NOT NULL DEFAULT FALSE,
  "expiresAt" TIMESTAMPTZ,
  status VARCHAR(16),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'announcements'::regclass AND conname = 'announcements_record_shape') THEN
    ALTER TABLE announcements ADD CONSTRAINT announcements_record_shape CHECK (
      jsonb_typeof(payload) = 'object' AND COALESCE((
        (kind IN ('notice', 'banner', 'poll', 'form') AND "parentId" IS NULL AND "userId" IS NULL AND "expiresAt" IS NOT NULL AND status IS NULL)
        OR (kind = 'receipt' AND "parentId" IS NOT NULL AND "userId" IS NOT NULL AND "expiresAt" IS NULL AND status IN ('viewed', 'dismissed', 'submitted') AND NOT active)
      ), FALSE)
    );
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS announcements_recipient_unique ON announcements("parentId", "userId") WHERE kind = 'receipt';
CREATE INDEX IF NOT EXISTS announcements_active_expiry ON announcements("expiresAt", id) WHERE active;
CREATE INDEX IF NOT EXISTS announcements_parent ON announcements("parentId") WHERE "parentId" IS NOT NULL;
