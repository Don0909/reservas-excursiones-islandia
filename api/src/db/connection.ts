import { DatabaseSync } from "node:sqlite";
import { runMigrations } from "./migrations.js";
import { schemaSql } from "./schema.js";

export function openDatabase(path: string): DatabaseSync {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA busy_timeout = 5000;");
  db.exec("PRAGMA foreign_keys = ON;");
  if (path !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL;");
  }
  db.exec(schemaSql);
  runMigrations(db);
  return db;
}
