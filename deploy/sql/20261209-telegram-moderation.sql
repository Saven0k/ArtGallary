CREATE TABLE IF NOT EXISTS telegram_accounts (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  telegram_id VARCHAR(20) UNIQUE,
  link_hash VARCHAR(64) UNIQUE,
  link_expires_at TIMESTAMPTZ,
  pending_delivery_id INTEGER,
  pending_approved BOOLEAN,
  pending_prompt_id INTEGER,
  pending_expires_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS telegram_moderation_deliveries (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES telegram_accounts(user_id) ON DELETE CASCADE,
  kind VARCHAR(10) NOT NULL,
  entity_id INTEGER NOT NULL,
  revision VARCHAR(64) NOT NULL,
  message_id INTEGER
);

CREATE UNIQUE INDEX IF NOT EXISTS telegram_delivery_revision
  ON telegram_moderation_deliveries (user_id, kind, entity_id, revision);

CREATE TABLE IF NOT EXISTS telegram_bot_state (
  id INTEGER PRIMARY KEY,
  "offset" BIGINT NOT NULL DEFAULT 0
);
