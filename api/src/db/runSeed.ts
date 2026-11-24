import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { openDatabase } from "./connection.js";
import { seedActivities } from "./seed.js";

const path = process.env.DB_PATH ?? "data/reservas.sqlite";
mkdirSync(dirname(path), { recursive: true });

const db = openDatabase(path);
const inserted = seedActivities(db);
console.log(`Seed completed: ${inserted} new activities in ${path}`);
db.close();
