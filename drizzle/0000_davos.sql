CREATE TABLE dv_entries (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,
  payload TEXT NOT NULL,
  stamp INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE dv_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE dv_attempts (
  id TEXT PRIMARY KEY NOT NULL,
  attempts INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
