import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { openDatabase } from "./connection.js";
import { seedDemoBookings } from "./demoBookings.js";
import { seedActivities } from "./seed.js";

const DEMO_DAYS = 14;

const path = process.env.DB_PATH ?? "data/reservas.sqlite";
mkdirSync(dirname(path), { recursive: true });

const db = openDatabase(path);
const inserted = seedActivities(db);
const bookings = seedDemoBookings(db, new Date(), DEMO_DAYS);
console.log(
  `Seed completed: ${inserted} new activities and ${bookings} demo bookings for the next ${DEMO_DAYS} days in ${path}`,
);
db.close();
