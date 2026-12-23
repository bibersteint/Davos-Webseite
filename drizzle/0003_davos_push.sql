-- One anonymous device cookie per Davos installation. Subscription URLs and
-- encryption material never enter the group feed or any backup made by the UI.
CREATE TABLE dv_devices (
 id TEXT PRIMARY KEY NOT NULL,
 fingerprint TEXT NOT NULL UNIQUE,
 person INTEGER NOT NULL CHECK (person BETWEEN 0 AND 3),
 label TEXT NOT NULL,
 created INTEGER NOT NULL,
 expires INTEGER NOT NULL,
 subscription TEXT,
 endpoint TEXT UNIQUE,
 preview INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE dv_push_rules (
 person INTEGER PRIMARY KEY CHECK (person BETWEEN -1 AND 3),
 sending INTEGER NOT NULL DEFAULT 1,
 receiving INTEGER NOT NULL DEFAULT 1
);
--> statement-breakpoint
CREATE TABLE dv_note_reads (
 entry TEXT NOT NULL REFERENCES dv_entries(id) ON DELETE CASCADE,
 person INTEGER NOT NULL CHECK (person BETWEEN 0 AND 3),
 stamp INTEGER NOT NULL,
 PRIMARY KEY (entry,person)
);
