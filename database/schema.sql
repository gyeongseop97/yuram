CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  created INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS walkers (
  room TEXT NOT NULL,
  id TEXT NOT NULL,
  updated INTEGER NOT NULL,
  avatar TEXT NOT NULL,
  view TEXT NOT NULL,
  signal TEXT,
  player_key TEXT,
  nickname TEXT,
  coat INTEGER,
  PRIMARY KEY (room, id)
);

CREATE INDEX IF NOT EXISTS walkers_updated ON walkers(updated);

CREATE TABLE IF NOT EXISTS handholds (
  room TEXT NOT NULL,
  id TEXT NOT NULL,
  leader TEXT NOT NULL,
  follower TEXT NOT NULL,
  side INTEGER NOT NULL,
  created INTEGER NOT NULL,
  accepted INTEGER,
  PRIMARY KEY (room, id)
);

CREATE TABLE IF NOT EXISTS travel_accounts (
  owner TEXT PRIMARY KEY,
  revision INTEGER NOT NULL,
  snapshot TEXT NOT NULL,
  last_request TEXT,
  last_message TEXT
);

CREATE TABLE IF NOT EXISTS home_visits (
  room TEXT NOT NULL,
  player TEXT NOT NULL,
  host TEXT NOT NULL,
  visit TEXT NOT NULL,
  owner TEXT,
  city TEXT NOT NULL,
  updated INTEGER NOT NULL,
  pose TEXT NOT NULL,
  chat TEXT,
  PRIMARY KEY (room, player)
);

CREATE INDEX IF NOT EXISTS home_visits_members ON home_visits(room,visit);
CREATE INDEX IF NOT EXISTS home_visits_updated ON home_visits(updated);

CREATE TABLE IF NOT EXISTS home_invites (
  room TEXT NOT NULL,
  recipient TEXT NOT NULL,
  host TEXT NOT NULL,
  visit TEXT NOT NULL,
  token TEXT NOT NULL,
  expires INTEGER NOT NULL,
  PRIMARY KEY (room, recipient)
);

CREATE INDEX IF NOT EXISTS home_invites_expires ON home_invites(expires);
