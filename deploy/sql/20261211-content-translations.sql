CREATE TABLE IF NOT EXISTS content_translations (
  key VARCHAR(64) PRIMARY KEY,
  source_text TEXT NOT NULL,
  source_language VARCHAR(2) NOT NULL,
  target_language VARCHAR(2) NOT NULL,
  model VARCHAR(255) NOT NULL,
  translated_text TEXT NOT NULL
);
