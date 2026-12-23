-- One delivery receipt. No message, email, ticket, device ID or subscription.
CREATE TABLE dv_private_receipt (
  id INTEGER PRIMARY KEY CHECK (id=1),
  slot INTEGER NOT NULL,
  stamp INTEGER NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('reserved','accepted','failed'))
);
