export const schemaSql = `
CREATE TABLE IF NOT EXISTS activities (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('aurora', 'nature', 'whales', 'adventure')),
  price_isk INTEGER NOT NULL CHECK (price_isk > 0),
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  max_guests_per_day INTEGER NOT NULL CHECK (max_guests_per_day > 0),
  image_url TEXT,
  image_credit TEXT
);

CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY,
  reference_code TEXT NOT NULL UNIQUE,
  activity_id INTEGER NOT NULL REFERENCES activities (id),
  date TEXT NOT NULL CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  guests INTEGER NOT NULL CHECK (guests > 0),
  customer_name TEXT NOT NULL CHECK (length(customer_name) BETWEEN 1 AND 100),
  customer_email TEXT NOT NULL CHECK (length(customer_email) BETWEEN 3 AND 254),
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_bookings_activity_date ON bookings (activity_id, date);
`;
