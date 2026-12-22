
import type { DatabaseSync } from 'node:sqlite';
import { demoPrices } from './demo-prices';

const legacyDemoEtbPerUsd = 150;

export function migrateToEtb(db: DatabaseSync) {
  db.exec(`
    ALTER TABLE listings RENAME COLUMN unit_price_cents TO unit_price_minor;
    ALTER TABLE demand_requests RENAME COLUMN max_unit_price_cents TO max_unit_price_minor;
    ALTER TABLE transactions RENAME COLUMN unit_price_cents TO unit_price_minor;
  `);

  const updateSeedPrice = db.prepare(`
    UPDATE listings
    SET unit_price_minor = ?
    WHERE id = ? AND unit_price_minor = ?
  `);
  const repricedIds: string[] = [];

  for (const [id, { legacyUsdMinor, etbMinor }] of Object.entries(demoPrices)) {
    if (updateSeedPrice.run(etbMinor, id, legacyUsdMinor).changes) repricedIds.push(id);
  }

  const exclusions = repricedIds.length ? ` WHERE id NOT IN (${repricedIds.map(() => '?').join(', ')})` : '';
  db.prepare(`UPDATE listings SET unit_price_minor = unit_price_minor * ?${exclusions}`).run(legacyDemoEtbPerUsd, ...repricedIds);
  db.prepare('UPDATE demand_requests SET max_unit_price_minor = max_unit_price_minor * ?').run(legacyDemoEtbPerUsd);
  db.prepare('UPDATE transactions SET unit_price_minor = unit_price_minor * ?').run(legacyDemoEtbPerUsd);
  db.exec('PRAGMA user_version = 2');
}
