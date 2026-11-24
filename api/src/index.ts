import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createApp } from "./app.js";
import { openDatabase } from "./db/connection.js";

const dbPath = process.env.DB_PATH ?? "data/reservas.sqlite";
mkdirSync(dirname(dbPath), { recursive: true });

const db = openDatabase(dbPath);
const app = createApp(db);
const port = Number(process.env.PORT ?? 3000);

app.listen(port, () => {
  console.log(`API escuchando en http://localhost:${port}`);
});
