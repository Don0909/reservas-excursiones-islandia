import type { DatabaseSync } from "node:sqlite";
import { seedData } from "./seedData.js";
import { withTransaction } from "./transaction.js";

export function seedActivities(db: DatabaseSync): number {
  const insert = db.prepare(
    `INSERT OR IGNORE INTO activities
      (id, slug, title, description, category, price_isk, duration_minutes,
       max_guests_per_day, image_url, image_credit, max_wave_height_m)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  return withTransaction(db, () => {
    let inserted = 0;
    for (const a of seedData) {
      const result = insert.run(
        a.id,
        a.slug,
        a.title,
        a.description,
        a.category,
        a.priceIsk,
        a.durationMinutes,
        a.maxGuestsPerDay,
        a.imageUrl,
        a.imageCredit,
        a.maxWaveHeightM,
      );
      inserted += Number(result.changes);
    }
    return inserted;
  });
}
