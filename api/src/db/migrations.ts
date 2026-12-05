import type { DatabaseSync } from "node:sqlite";
import { withTransaction } from "./transaction.js";

interface Migration {
  version: number;
  sql: string;
}

// La versión 1 es el esquema base de schema.ts. Cada cambio posterior va aquí, una sola vez.
export const migrations: Migration[] = [
  {
    version: 2,
    sql: `
      ALTER TABLE bookings ADD COLUMN idempotency_key TEXT;
      CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_idempotency_key
        ON bookings (idempotency_key) WHERE idempotency_key IS NOT NULL;
    `,
  },
  {
    version: 3,
    sql: `
      ALTER TABLE bookings ADD COLUMN unit_price_isk INTEGER;
      UPDATE bookings
        SET unit_price_isk = (SELECT price_isk FROM activities WHERE activities.id = bookings.activity_id)
        WHERE unit_price_isk IS NULL;
    `,
  },
  {
    // Límite de oleaje para las excursiones en barco; NULL en las que no salen al mar.
    version: 4,
    sql: `
      ALTER TABLE activities ADD COLUMN max_wave_height_m REAL
        CHECK (max_wave_height_m IS NULL OR max_wave_height_m > 0);
      UPDATE activities SET max_wave_height_m = 3.0 WHERE slug = 'whale-watching-reykjavik';
    `,
  },
  {
    // Hora a la que el guía marcó a la reserva como embarcada; NULL hasta entonces.
    version: 5,
    sql: `
      ALTER TABLE bookings ADD COLUMN checked_in_at TEXT;
    `,
  },
];

export const latestVersion = migrations.at(-1)?.version ?? 1;

function currentVersion(db: DatabaseSync): number {
  const row = db.prepare("PRAGMA user_version").get() as unknown as { user_version: number };
  return Math.max(Number(row.user_version), 1);
}

export function runMigrations(db: DatabaseSync): void {
  for (const migration of migrations) {
    if (migration.version <= currentVersion(db)) continue;
    withTransaction(db, () => {
      if (migration.version <= currentVersion(db)) return;
      db.exec(migration.sql);
      db.exec(`PRAGMA user_version = ${migration.version}`);
    });
  }
}
