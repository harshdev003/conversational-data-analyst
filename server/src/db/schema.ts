export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS branches (
  branch_id   INTEGER PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  city        TEXT NOT NULL,
  region      TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS customers (
  customer_id INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  segment     TEXT NOT NULL CHECK (segment IN ('Retail','SME','Corporate')),
  branch_id   INTEGER NOT NULL REFERENCES branches(branch_id),
  joined_on   TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS onboarding_applications (
  application_id INTEGER PRIMARY KEY,
  customer_id    INTEGER NOT NULL REFERENCES customers(customer_id),
  branch_id      INTEGER NOT NULL REFERENCES branches(branch_id),
  segment        TEXT NOT NULL CHECK (segment IN ('Retail','SME','Corporate')),
  product        TEXT NOT NULL,
  status         TEXT NOT NULL CHECK (status IN ('Approved','Rejected','Pending')),
  submitted_on   TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS transactions (
  transaction_id INTEGER PRIMARY KEY,
  customer_id    INTEGER NOT NULL REFERENCES customers(customer_id),
  amount         REAL NOT NULL CHECK (amount > 0),
  channel        TEXT NOT NULL,
  transacted_on  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_app_branch ON onboarding_applications(branch_id);
CREATE INDEX IF NOT EXISTS idx_app_date ON onboarding_applications(submitted_on);
CREATE INDEX IF NOT EXISTS idx_tx_customer ON transactions(customer_id);
`;
