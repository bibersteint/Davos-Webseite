-- Empty policy means only the private administrator may delete anything.
CREATE TABLE dv_rights (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL,
  permissions TEXT NOT NULL
);
