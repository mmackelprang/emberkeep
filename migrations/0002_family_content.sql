-- Family content that has no home in 0001 (docs/SPEC.md section 10): the label under each
-- trip tier, and per-family overrides of card names and notes. Seeded from family/family.json.

ALTER TABLE settings ADD COLUMN tier_day_label TEXT NOT NULL DEFAULT '' CHECK (length(tier_day_label) <= 60);
ALTER TABLE settings ADD COLUMN tier_weekend_label TEXT NOT NULL DEFAULT '' CHECK (length(tier_weekend_label) <= 60);
ALTER TABLE settings ADD COLUMN tier_big_label TEXT NOT NULL DEFAULT '' CHECK (length(tier_big_label) <= 60);

CREATE TABLE card_overrides (
  card_id TEXT PRIMARY KEY,                 -- a card id from src/content/cards.ts
  name    TEXT CHECK (name IS NULL OR length(name) BETWEEN 1 AND 40),
  note    TEXT CHECK (note IS NULL OR length(note) BETWEEN 1 AND 140)
);
