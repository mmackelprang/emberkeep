-- EmberKeep starting schema. Times are UTC ISO strings; "day" is YYYY-MM-DD in the hero's time zone.
-- No real names or personal details belong in this file. Family values are seeded from family/family.json.

CREATE TABLE settings (
  id           INTEGER PRIMARY KEY CHECK (id = 1),
  rev          INTEGER NOT NULL DEFAULT 1,
  timezone     TEXT NOT NULL DEFAULT 'UTC',   -- IANA name, set at seeding
  game_title   TEXT NOT NULL DEFAULT 'EmberKeep' CHECK (length(game_title) BETWEEN 1 AND 40),
  hero_name    TEXT NOT NULL DEFAULT 'Hero',
  dragon_name  TEXT NOT NULL DEFAULT 'Vesper',
  dragon_skin  TEXT NOT NULL DEFAULT 'agate',
  school_break INTEGER NOT NULL DEFAULT 0 CHECK (school_break IN (0, 1)),
  food_notes   INTEGER NOT NULL DEFAULT 0 CHECK (food_notes IN (0, 1)),  -- optional module, off by default
  started_on   TEXT NOT NULL
);

CREATE TABLE people (
  id         INTEGER PRIMARY KEY,
  role       TEXT NOT NULL CHECK (role IN ('hero', 'parent', 'grandparent')),
  name       TEXT NOT NULL,
  link_hash  TEXT NOT NULL UNIQUE,          -- SHA-256 of the link token, never the token
  active     INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX one_hero ON people (role) WHERE role = 'hero' AND active = 1;

CREATE TABLE sessions (
  id_hash    TEXT PRIMARY KEY,
  person_id  INTEGER NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);
CREATE INDEX sessions_person ON sessions (person_id);

CREATE TABLE quests (
  id          INTEGER PRIMARY KEY,
  slug        TEXT UNIQUE,                  -- only for built-in quests the code refers to, such as 'breather'
  name        TEXT NOT NULL,
  skill       TEXT NOT NULL CHECK (skill IN ('vit', 'ord', 'lore', 'calm', 'heart')),
  kind        TEXT NOT NULL CHECK (kind IN ('day', 'school', 'side')),
  private     INTEGER NOT NULL DEFAULT 1 CHECK (private IN (0, 1)),  -- private until a parent shares it
  active      INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  mastered_at TEXT,
  created_at  TEXT NOT NULL
);

CREATE TABLE completions (
  id         INTEGER PRIMARY KEY,
  quest_id   INTEGER NOT NULL REFERENCES quests (id),
  day        TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'approved', 'returned')),
  skill      TEXT,                          -- skill, xp and embers are fixed at approval
  xp         INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
  embers     INTEGER NOT NULL DEFAULT 0 CHECK (embers >= 0),
  sent_at    TEXT NOT NULL,
  decided_at TEXT,
  decided_by INTEGER REFERENCES people (id),
  CHECK (status <> 'approved' OR (skill IS NOT NULL AND xp > 0 AND decided_at IS NOT NULL))
);
CREATE UNIQUE INDEX one_per_day ON completions (quest_id, day) WHERE status <> 'returned';
CREATE INDEX completions_status ON completions (status);

CREATE TABLE rewards (
  id     INTEGER PRIMARY KEY,
  name   TEXT NOT NULL,
  cost   INTEGER NOT NULL CHECK (cost BETWEEN 1 AND 999),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
);

CREATE TABLE claims (
  id         INTEGER PRIMARY KEY,
  reward_id  INTEGER REFERENCES rewards (id),
  name       TEXT NOT NULL,                 -- copied, so later edits don't change what was earned
  cost       INTEGER NOT NULL CHECK (cost > 0),
  claimed_at TEXT NOT NULL,
  given_at   TEXT
);

CREATE TABLE card_picks (
  pick_no   INTEGER PRIMARY KEY,            -- 1, 2, 3...; stops two tabs using the same pick
  card_id   TEXT NOT NULL UNIQUE,
  picked_at TEXT NOT NULL
);

CREATE TABLE board (
  sticker_id TEXT PRIMARY KEY,              -- a built-in id, or 'quest:<id>' for a mastered quest
  x          REAL NOT NULL CHECK (x BETWEEN 0 AND 100),
  y          REAL NOT NULL CHECK (y BETWEEN 0 AND 100),
  angle      REAL NOT NULL DEFAULT 0
);

CREATE TABLE trips (
  id      INTEGER PRIMARY KEY,
  tier    TEXT NOT NULL CHECK (tier IN ('day', 'weekend', 'big')),
  name    TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  ends_on TEXT,                             -- hidden after this day, for dated events
  active  INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
);

CREATE TABLE wishes (
  trip_id    INTEGER PRIMARY KEY REFERENCES trips (id),
  created_at TEXT NOT NULL
);

CREATE TABLE messages (
  id         INTEGER PRIMARY KEY,
  person_id  INTEGER NOT NULL REFERENCES people (id),
  body       TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 140),
  created_at TEXT NOT NULL
);

CREATE TABLE memes (
  id         INTEGER PRIMARY KEY,
  body       TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 140),
  guess      TEXT,
  guessed_by INTEGER REFERENCES people (id),
  verdict    TEXT CHECK (verdict IN ('correct', 'close', 'no')),
  created_at TEXT NOT NULL
);

-- Hero and parents only. Never send to grandparents, never count, never pay.
CREATE TABLE food_notes (
  id         INTEGER PRIMARY KEY,
  food       TEXT NOT NULL,
  did        TEXT NOT NULL CHECK (did IN ('looked', 'touched', 'smelled', 'tasted')),
  notes      TEXT NOT NULL DEFAULT '',
  verdict    TEXT NOT NULL CHECK (verdict IN ('return', 'suspicious', 'not_today', 'banned')),
  created_at TEXT NOT NULL
);

-- Things for adults to ask about. If quest_id is set, check that quest's current "private" flag on every read.
CREATE TABLE feed (
  id         INTEGER PRIMARY KEY,
  kind       TEXT NOT NULL,
  quest_id   INTEGER REFERENCES quests (id),
  body       TEXT NOT NULL,
  ask        TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX feed_recent ON feed (created_at DESC);
