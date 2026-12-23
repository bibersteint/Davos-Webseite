-- One current fix and one optional short-lived "Here" pin per person.
-- Nothing in the permanent message feed includes a GPS position.
CREATE TABLE dv_positions (
  person INTEGER NOT NULL CHECK(person BETWEEN 0 AND 3),
  mode TEXT NOT NULL CHECK(mode IN ('live','pin')),
  device TEXT NOT NULL REFERENCES dv_devices(id) ON DELETE CASCADE,
  lease TEXT NOT NULL UNIQUE,
  note TEXT REFERENCES dv_entries(id) ON DELETE CASCADE,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  accuracy INTEGER NOT NULL,
  measured INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  PRIMARY KEY(person,mode)
);
