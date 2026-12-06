import { Db } from './Database';

/**
 * The phone's database. Bump SCHEMA_VERSION and add a step to MIGRATIONS to change it; a step
 * only ever runs once per phone (SQLite's `user_version` remembers how far it got).
 * Dates are `YYYY-MM-DD` text, times `HH:MM`, timestamps ISO text, `splits`/`shares` JSON text.
 * Rules that need a look at other rows (who may edit what, split totals) live in the services.
 */
const MIGRATIONS: string[] = [
  `
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE profiles (
  id TEXT PRIMARY KEY REFERENCES accounts (id) ON DELETE CASCADE,
  display_name TEXT CHECK (display_name IS NULL OR length(display_name) BETWEEN 1 AND 50),
  created_at TEXT NOT NULL
);
CREATE TABLE app_state (
  key TEXT PRIMARY KEY,
  value TEXT
);
CREATE TABLE trips (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 3 AND 50),
  destination TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  budget_cents INTEGER NOT NULL DEFAULT 0 CHECK (budget_cents >= 0),
  invite_code TEXT UNIQUE CHECK (
    invite_code IS NULL OR (length(invite_code) = 6 AND invite_code NOT GLOB '*[^A-Z0-9]*')
  ),
  created_at TEXT NOT NULL,
  CHECK (end_date >= start_date)
);
CREATE TABLE trip_members (
  trip_id TEXT NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('organizer', 'member')),
  PRIMARY KEY (trip_id, user_id)
);
CREATE INDEX trip_members_user_idx ON trip_members (user_id);
CREATE TABLE itinerary_items (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 100),
  time TEXT,
  location TEXT CHECK (location IS NULL OR length(location) <= 120),
  notes TEXT CHECK (notes IS NULL OR length(notes) <= 1000),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by TEXT REFERENCES profiles (id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX itinerary_items_trip_day_idx ON itinerary_items (trip_id, day, sort_order);
CREATE TABLE expenses (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  paid_by TEXT NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  description TEXT NOT NULL CHECK (length(trim(description)) BETWEEN 1 AND 80),
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0 AND amount_cents <= 100000000),
  category TEXT NOT NULL DEFAULT 'other'
    CHECK (category IN ('lodging', 'food', 'transport', 'activities', 'shopping', 'other')),
  splits TEXT NOT NULL,
  shares TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX expenses_trip_idx ON expenses (trip_id, created_at);
CREATE TABLE settlements (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  from_user TEXT NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  to_user TEXT NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0 AND amount_cents <= 100000000),
  created_at TEXT NOT NULL,
  CHECK (from_user <> to_user)
);
CREATE INDEX settlements_trip_idx ON settlements (trip_id, created_at);
CREATE TABLE checklist_items (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 100),
  category TEXT NOT NULL DEFAULT 'todo' CHECK (category IN ('packing', 'todo', 'booking')),
  assigned_to TEXT REFERENCES profiles (id) ON DELETE SET NULL,
  done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
  completed_by TEXT REFERENCES profiles (id) ON DELETE SET NULL,
  completed_at TEXT,
  created_by TEXT REFERENCES profiles (id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX checklist_items_trip_idx ON checklist_items (trip_id, created_at);
CREATE TABLE trip_announcements (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 500),
  created_by TEXT REFERENCES profiles (id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX trip_announcements_trip_idx ON trip_announcements (trip_id, created_at);
CREATE TABLE activity_comments (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES itinerary_items (id) ON DELETE CASCADE,
  trip_id TEXT NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 500),
  created_by TEXT REFERENCES profiles (id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX activity_comments_trip_idx ON activity_comments (trip_id, created_at);
CREATE TABLE trip_messages (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 500),
  item_id TEXT REFERENCES itinerary_items (id) ON DELETE SET NULL,
  created_by TEXT REFERENCES profiles (id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX trip_messages_trip_idx ON trip_messages (trip_id, created_at);
CREATE TABLE tickets (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 80),
  kind TEXT NOT NULL DEFAULT 'other' CHECK (kind IN ('flight', 'transit', 'attraction', 'event', 'other')),
  day TEXT NOT NULL,
  time TEXT,
  location TEXT CHECK (location IS NULL OR length(location) <= 120),
  confirmation_code TEXT CHECK (confirmation_code IS NULL OR length(confirmation_code) <= 40),
  seat TEXT CHECK (seat IS NULL OR length(seat) <= 40),
  notes TEXT CHECK (notes IS NULL OR length(notes) <= 500),
  holder_id TEXT REFERENCES profiles (id) ON DELETE SET NULL,
  photo_path TEXT CHECK (photo_path IS NULL OR length(photo_path) <= 200),
  created_by TEXT REFERENCES profiles (id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX tickets_trip_idx ON tickets (trip_id, day, time);
`,
  // 2: the planning stage. A trip can start as a list of ideas (where to go, what to do) that the group
  // votes on; the winning idea becomes the destination. Older trips are already planned.
  `
ALTER TABLE trips ADD COLUMN stage TEXT NOT NULL DEFAULT 'planned' CHECK (stage IN ('ideas', 'voting', 'planned'));
ALTER TABLE trips ADD COLUMN chosen_idea_id TEXT;
CREATE TABLE trip_ideas (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  destination TEXT NOT NULL CHECK (length(trim(destination)) BETWEEN 1 AND 80),
  plan TEXT NOT NULL DEFAULT '' CHECK (length(plan) <= 500),
  est_cost_cents INTEGER CHECK (est_cost_cents IS NULL OR est_cost_cents >= 0),
  created_by TEXT REFERENCES profiles (id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX trip_ideas_trip_idx ON trip_ideas (trip_id, created_at);
CREATE TABLE idea_votes (
  trip_id TEXT NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  voter_id TEXT NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  idea_id TEXT NOT NULL REFERENCES trip_ideas (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (trip_id, voter_id)
);
`,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

/** Bring the database up to the current schema. Safe to call on every launch. */
export async function migrate(db: Db): Promise<void> {
  const row = await db.first<{ user_version: number }>('PRAGMA user_version');
  const from = row?.user_version ?? 0;
  for (let version = from; version < MIGRATIONS.length; version++) {
    await db.transaction(async () => {
      await db.exec(MIGRATIONS[version]);
      await db.exec(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
