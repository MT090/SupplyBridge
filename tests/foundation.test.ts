
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { demandInput, listingInput, marketplaceQuery, organizationInput, transactionInput, type DemandInput, type ListingInput } from '../src/domain/contracts';
import { findMatches } from '../src/domain/matching';
import { etb } from '../src/domain/format';
import { MAX_UNIT_PRICE_MINOR } from '../src/domain/money';
import { summarizeInventory } from '../src/domain/overview';
import { openDatabase, withWriteTransaction } from '../src/server/database';
import { repository } from '../src/server/repository';
import { schema } from '../src/server/schema';

const supplier = {
  name: 'Pilot Surplus', industry: 'Manufacturing', location: 'Portland, OR',
  email: 'stock@pilot.example', description: 'Test supplier',
} as const;
const lot: ListingInput = {
  organizationId: 'seller', title: 'Pilot corrugated box', category: 'Packaging', material: 'Corrugated cardboard',
  specification: 'Double wall', condition: 'New', quantity: 200, unit: 'each', unitPriceMinor: 185,
  status: 'available', description: 'Stored in a clean warehouse.',
};
const need: DemandInput = {
  organizationId: 'buyer', title: 'Shipping cartons', category: 'Packaging', material: 'CORRUGATED  CARDBOARD',
  specification: ' double wall ', quantity: 100, unit: 'each', maxUnitPriceMinor: 250, description: '',
};

function setup() {
  const db = openDatabase(':memory:');
  const repo = repository(db);
  repo.createOrganization(supplier, 'seller');
  repo.createOrganization({ ...supplier, name: 'Pilot Buyer' }, 'buyer');
  return { db, repo };
}

test('shared validation normalizes organization fields and rejects invalid resource inputs', () => {
  const parsed = organizationInput.parse({ ...supplier, name: '   Pilot Surplus   ', email: 'STOCK@PILOT.EXAMPLE' });
  assert.equal(parsed.name, supplier.name);
  assert.equal(parsed.email, supplier.email);
  assert.equal(organizationInput.safeParse({ ...supplier, email: 'bad' }).success, false);
  assert.equal(listingInput.safeParse({ ...lot, quantity: 0 }).success, false);
  assert.equal(listingInput.safeParse({ ...lot, category: 'Unknown' }).success, false);
  assert.equal(listingInput.safeParse({ ...lot, unitPriceMinor: 1.5 }).success, false);
  assert.equal(marketplaceQuery.safeParse({ sort: 'unknown' }).success, false);
  assert.equal(demandInput.safeParse({ ...need, maxUnitPriceMinor: -1 }).success, false);
  assert.equal(transactionInput.safeParse({ demandId: null, listingId: 'a', buyerOrganizationId: 'b', quantity: 1, unitPriceMinor: 0 }).success, true);
});

test('organization uniqueness, archive guard, update and restore preserve marketplace visibility', () => {
  const { db, repo } = setup();
  try {
    assert.throws(() => repo.createOrganization({ ...supplier, name: supplier.name.toUpperCase() }), { code: 'CONFLICT' });
    repo.createListing(lot, 'item');
    assert.throws(() => repo.setOrganizationArchived('seller', true), { code: 'CONFLICT' });
    repo.updateOrganization('seller', { ...supplier, name: 'New Supplier' });
    assert.equal(repo.getListing('item').organizationName, 'New Supplier');
    repo.archiveListing('item');
    assert.equal(repo.setOrganizationArchived('seller', true).archived, true);
    assert.throws(() => repo.updateListing('item', lot), { code: 'CONFLICT' });
    assert.throws(() => repo.createListing(lot, 'blocked'), { code: 'CONFLICT' });
    assert.equal(repo.setOrganizationArchived('seller', false).archived, false);
    repo.updateListing('item', lot);
    assert.equal(repo.marketplace({ q: '', sort: 'newest' }).length, 1);
  } finally { db.close(); }
});

test('marketplace respects visibility, literal and multi-field search, filters and selected order', () => {
  const { db, repo } = setup();
  try {
    repo.createListing(lot, 'base');
    repo.createListing({ ...lot, title: '50% reclaimed cartons', unitPriceMinor: 300, condition: 'Good' }, 'special');
    repo.createListing({ ...lot, title: 'Draft cartons', status: 'draft' }, 'draft');
    repo.createListing({ ...lot, title: 'Sold out' }, 'sold-out');
    db.prepare('UPDATE listings SET quantity = 0 WHERE id = ?').run('sold-out');
    repo.createListing({ ...lot, title: 'Steel', category: 'Metals', quantity: 250, unitPriceMinor: 100 }, 'metal');
    const search = (query: Record<string, string>) => repo.marketplace(marketplaceQuery.parse(query)).map(item => item.id);
    assert.deepEqual(search({ q: 'PORTLAND corrugated', sort: 'price-asc' }), ['metal', 'base', 'special']);
    assert.deepEqual(search({ q: '%', sort: 'newest' }), ['special']);
    assert.deepEqual(search({ q: '_', sort: 'newest' }), []);
    assert.deepEqual(search({ category: 'Packaging', condition: 'Good' }), ['special']);
    assert.deepEqual(search({ sort: 'price-desc' }), ['special', 'base', 'metal']);
    assert.equal(search({ sort: 'quantity-desc' })[0], 'metal');
    assert.deepEqual(search({ q: 'Draft' }), []);
  } finally { db.close(); }
});

test('matching hard constraints exclude incompatible stock and rank by price savings', () => {
  const { db, repo } = setup();
  try {
    const change = (id: string, fields: Partial<ListingInput> = {}) => repo.createListing({ ...lot, ...fields }, id);
    const listings = [
      change('base'), change('cheaper', { unitPriceMinor: 120 }),
      change('same-org', { organizationId: 'buyer' }), change('draft', { status: 'draft' }),
      change('budget', { unitPriceMinor: 251 }), change('quantity', { quantity: 99 }), change('unit', { unit: 'kg' }),
      change('spec', { specification: 'Single wall' }), change('category', { category: 'Metals' }),
      change('material', { material: 'HDPE' }),
      change('archived', { status: 'archived' }),
    ];
    const results = findMatches(listings, need);
    assert.deepEqual(results.map(result => result.listing.id), ['cheaper', 'base']);
    assert.ok(results[0].score > results[1].score);
    assert.equal(results[0].reasons.length, 4);
    assert.deepEqual(findMatches(listings, { ...need, maxUnitPriceMinor: 0 }), []);
    assert.ok(findMatches(listings, { ...need, maxUnitPriceMinor: null, specification: '' }).some(result => result.listing.id === 'spec'));
  } finally { db.close(); }
});

test('dashboard calculates published stock value and separates drafts from available inventory', () => {
  const { db, repo } = setup();
  try {
    const first = repo.createListing(lot, 'base', null, '2025-01-01T00:00:00.000Z');
    const second = repo.createListing({ ...lot, status: 'draft' }, 'draft', null, '2025-01-02T00:00:00.000Z');
    assert.equal(Object.getPrototypeOf(first), Object.prototype);
    assert.equal(Object.getPrototypeOf(repo.listInventory()[0]), Object.prototype);
    assert.equal(Object.getPrototypeOf(repo.marketplace({ q: '', sort: 'newest' })[0]), Object.prototype);
    const result = summarizeInventory([first, second]);
    assert.equal(result.totalValue, BigInt(lot.quantity * lot.unitPriceMinor));
    assert.equal(result.liveCount, 1);
    assert.equal(result.draftCount, 1);
    assert.equal(result.mix[0].category, 'Packaging');
    assert.equal(result.recent[0].id, 'draft');
  } finally { db.close(); }
});

test('ETB validation and formatting preserve minor units even for large stock totals', () => {
  assert.equal(listingInput.safeParse({ ...lot, unitPriceMinor: MAX_UNIT_PRICE_MINOR }).success, true);
  assert.equal(listingInput.safeParse({ ...lot, unitPriceMinor: MAX_UNIT_PRICE_MINOR + 1 }).success, false);
  assert.equal(listingInput.safeParse({ ...lot, unitPriceMinor: undefined, unitPriceCents: 185 }).success, false);
  const base = { ...lot, quantity: 1_000_000, unitPriceMinor: MAX_UNIT_PRICE_MINOR - 1,
    id: 'bulk', organizationName: 'Supplier', location: 'Portland, OR', image: null, createdAt: '', updatedAt: '' };
  const small = { ...base, id: 'small', quantity: 1, unitPriceMinor: 25 };
  const summary = summarizeInventory([base, small]);
  assert.equal(summary.totalValue, 14_999_999_999_000_025n);
  assert.equal(etb(summary.totalValue).replace(/\s/g, ' '), 'ETB 149,999,999,990,000.25');
  assert.equal(etb(15_250).replace(/\s/g, ' '), 'ETB 152.50');
});

test('v1 upgrade reprices seed stock and converts custom USD amounts once', () => {
  const directory = mkdtempSync(join(tmpdir(), 'supplybridge-etb-'));
  const path = join(directory, 'v1.sqlite');
  const now = '2026-01-01T00:00:00.000Z';

  try {
    const legacy = new DatabaseSync(path);
    try {
      legacy.exec(schema);
      const repo = repository(legacy);
      repo.createOrganization(supplier, 'seller');
      repo.createOrganization({ ...supplier, name: 'Pilot Buyer' }, 'buyer');
      const insert = legacy.prepare(`INSERT INTO listings
        (id, organization_id, title, category, material, specification, condition, quantity, unit,
          unit_price_cents, description, status, created_at, updated_at)
        VALUES (?, 'seller', ?, 'Packaging', ?, '', 'New', 135, 'each', ?, ?, 'available', ?, ?)`);
      insert.run('corrugated', lot.title, lot.material, 185, lot.description, now, now);
      insert.run('aluminum', 'Custom aluminum price', 'Aluminum', 425, lot.description, now, now);
      legacy.exec(`INSERT INTO demand_requests VALUES ('demand','buyer','Request','Packaging','Cardboard','',2,'each',250,'','open','${now}','${now}');
        INSERT INTO demand_requests VALUES ('unpriced','buyer','Request','Packaging','Cardboard','',2,'each',NULL,'','open','${now}','${now}');
        INSERT INTO transactions VALUES ('trade','demand','corrugated','buyer','seller',2,185,'proposed','${now}','${now}');`);
    } finally { legacy.close(); }

    for (let i = 0; i < 2; i++) {
      const db = openDatabase(path);
      try {
        const repo = repository(db);
        assert.equal(repo.getListing('corrugated').unitPriceMinor, 15_250);
        assert.equal(repo.getListing('aluminum').unitPriceMinor, 63_750);
        assert.equal(repo.getListing('aluminum').quantity, 135);
        assert.equal(db.prepare("SELECT max_unit_price_minor FROM demand_requests WHERE id = 'demand'").get()?.max_unit_price_minor, 37_500);
        assert.equal(db.prepare("SELECT max_unit_price_minor FROM demand_requests WHERE id = 'unpriced'").get()?.max_unit_price_minor, null);
        assert.equal(db.prepare('SELECT unit_price_minor FROM transactions').get()?.unit_price_minor, 27_750);
        assert.equal(db.prepare('PRAGMA user_version').get()?.user_version, 2);
      } finally { db.close(); }
    }
  } finally { rmSync(directory, { recursive: true }); }
});

test('SQLite retains mutations across new connections and rolls back failed multi-step writes', () => {
  const directory = mkdtempSync(join(tmpdir(), 'supplybridge-'));
  const path = join(directory, 'persistence.sqlite');
  try {
    const first = openDatabase(path);
    try {
      const repo = repository(first);
      repo.createOrganization(supplier, 'seller');
      assert.throws(() => withWriteTransaction(first, () => {
        repo.createListing(lot, 'rolled-back');
        throw new Error('failed write');
      }), /failed write/);
      repo.createListing(lot, 'persisted');
      repo.updateListing('persisted', { ...lot, quantity: 115 });
    } finally { first.close(); }
    const second = openDatabase(path);
    try {
      const repo = repository(second);
      assert.equal(repo.getListing('persisted').quantity, 115);
      assert.equal(repo.getOrganization('seller').name, supplier.name);
      assert.throws(() => repo.getListing('rolled-back'), { code: 'NOT_FOUND' });
      assert.throws(() => second.prepare('DELETE FROM organizations WHERE id = ?').run('seller'), /FOREIGN KEY/);
    } finally { second.close(); }
  } finally { rmSync(directory, { recursive: true }); }
});

test('demand and transaction tables enforce foreign keys and buyer/seller separation', () => {
  const { db, repo } = setup();
  try {
    repo.createListing(lot, 'lot');
    const now = new Date().toISOString();
    const demand = db.prepare(`INSERT INTO demand_requests
      (id, organization_id, title, category, material, specification, quantity, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    assert.throws(() => demand.run('bad', 'missing', need.title, need.category, need.material, '', 1, need.unit, '', now, now), /FOREIGN KEY/);
    demand.run('demand', 'buyer', need.title, need.category, need.material, '', 1, need.unit, '', now, now);
    const transaction = db.prepare(`INSERT INTO transactions
      (id, demand_id, listing_id, buyer_organization_id, seller_organization_id, quantity, unit_price_minor, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    assert.throws(() => transaction.run('bad', 'demand', 'lot', 'seller', 'seller', 1, 185, now, now), /CHECK/);
    transaction.run('valid', 'demand', 'lot', 'buyer', 'seller', 1, 185, now, now);
    assert.equal(db.prepare('SELECT status FROM transactions WHERE id = ?').get('valid')?.status, 'proposed');
  } finally { db.close(); }
});
