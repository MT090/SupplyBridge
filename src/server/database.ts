
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { schema } from './schema';
import { migrateToEtb } from './etb-migration';

export function openDatabase(path = process.env.SUPPLYBRIDGE_DB_PATH || resolve('data', 'supplybridge.sqlite')) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
    db.exec('BEGIN IMMEDIATE');
    const { user_version } = db.prepare('PRAGMA user_version').get() as { user_version: number };
    if (user_version > 2) throw new Error('Unsupported SupplyBridge database schema');
    if (user_version === 0) db.exec(schema);
    if (user_version < 2) migrateToEtb(db);
    db.exec('COMMIT');
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

let database: DatabaseSync | undefined;

export function getDatabase() {
  return database ??= openDatabase();
}

export function withWriteTransaction<T>(db: DatabaseSync, write: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = write();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
