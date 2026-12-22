
# Member 2 integration

Member 1 delivered the database schema, shared request and response contracts, organization and listing repositories, and compatibility scoring. Member 2 owns the demand and transaction workflows, their validation and integration tests, quality assurance, and application documentation.

## Startup

Run `npm ci`, `npm run seed`, and `npm run dev -- --hostname 127.0.0.1` from the project root with Node.js 22.13 or newer. The app opens at http://127.0.0.1:3000. Set `SUPPLYBRIDGE_DB_PATH` to an alternate file when testing. Use a separate database per test run.

Work from the pushed `develop/cycle-1` foundation. Keep demand and transaction changes on a separate branch for integration review.

## Existing contracts

| Source | Reuse |
| --- | --- |
| `src/domain/contracts.ts` | `DemandInput`, `DemandRequest`, `TransactionInput`, `Transaction`, the corresponding Zod schemas, the status constants, and the API envelopes. Demand prices use `maxUnitPriceMinor` (integer or `null`). Listing and transaction prices use `unitPriceMinor` (integer). |
| `src/domain/money.ts` | `CURRENCY_CODE`, `MINOR_UNITS_PER_BIRR`, and shared validation limits. A unit price of ETB 152.50 is `15250` on the wire. Display with `etb()` from `src/domain/format.ts`. |
| `src/server/schema.ts`, `src/server/etb-migration.ts` | The bootstrap and migration produce schema version 2 with `demand_requests` and `transactions`. Their money columns are `max_unit_price_minor` and `unit_price_minor`, respectively. Listing prices also use `unit_price_minor`. IDs and internal references are text. Store timestamps as UTC ISO 8601 strings. Demand defaults to `open` and transactions default to `proposed`. |
| `src/server/database.ts` | `getDatabase()` for route handlers, `openDatabase(path)` for tests, and synchronous `withWriteTransaction(db, fn)` for atomic changes. Foreign keys and WAL are enabled. |
| `src/server/repository.ts` | `repository(db)` for access to the underlying organization and listing, and `BusinessError` for conflict and missing-record failures. |
| `src/server/api.ts` | `handle(fn)` maps errors to HTTP, and `json(data, status)` returns `{ data }`. Validation is 400, missing records 404, conflicts 409, internal failures 500. |
| `src/domain/matching.ts` | `findMatches(listings, demand)` returns `Match[]`, ordered by score, then price, then ID. Feed it the available marketplace results and display the supplied reasons. |
| `src/components` | Reuse `Shell`, `PageHeading`, `Empty`, `ProductImage`, and `Drawer`. Reuse `etb`, `dateLabel`, and `number` from `src/domain/format.ts`. |

`POST /api/matches` accepts `DemandInput` and returns `{ data: Match[] }`, where each match contains `listing`, `score`, and `reasons`. It validates the buyer, excludes that buyer’s own listings, and checks category, material, optional specification, unit, requested quantity, and the optional ETB ceiling. It neither persists a demand nor reserves stock. `GET /api/inventory/[id]` exposes the full `Listing` contract for management, including draft and archived rows. `GET /api/marketplace` returns only available, in-stock listings from active organizations.

## Demand requests

1. Build `/demand` as an explicit App Router route with a server page and a client management component. Register the nav link in `workspaceViews` in `src/components/shell.tsx` after the route works. Use the existing shell and expose the shell’s create-listing action through a working handoff to inventory.
2. Add `GET/POST /api/demand` and `GET/PUT /api/demand/[id]`. Use `demandInput.parse(await request.json())` on writes. Keep identity, timestamps and lifecycle state server-owned. Return `DemandRequest` with camelCase field names.
3. Validate that the buyer is active inside the write transaction. While managing status, guard transitions with the current row status. The handoff proposes `open → cancelled` for withdrawal and `open → fulfilled` once completed transaction quantity covers the demand. Decide with the team how partial fulfillment appears before implementing the transition.
4. For suggestions, call `POST /api/matches` with the demand payload or call `findMatches(repo.marketplace({ q: '', category: demand.category, sort: 'newest' }), demand)` on the server. If the demand is partially fulfilled, pass the remaining quantity. The matching endpoint is a read-only preview.

## Transactions

1. Build `/transactions` as an explicit App Router route and register it in the navigation once functional. Add `GET/POST /api/transactions` and `GET/PATCH /api/transactions/[id]`. Parse creates with `transactionInput` and action-specific PATCH payloads with a separate Zod schema.
2. Resolve the seller from the listing on the server. Require an active seller and buyer, different organization IDs, available listing status, sufficient inventory, and a valid `unitPriceMinor` in ETB minor units. For demand-linked transactions verify that the request belongs to the buyer, remains open, and is compatible with the proposed quantity and terms. Decide how negotiated prices and partial demand fulfillment should work with the team.
3. Proposed lifecycle is `proposed → accepted → completed`, with cancellation from `proposed` or `accepted`. Reserve once on acceptance by updating the listing only when stock is sufficient, using `UPDATE ... WHERE quantity >= ? AND status = 'available'`. Handle reservation release on accepted cancellation and demand fulfillment on completion in the same SQLite write transaction as the guarded status transition. Treat duplicate or stale transitions explicitly and return 409 for invalid changes. Verify updates via the affected row count.
4. When accepting a transaction, store the authoritative seller, buyer, quantity and agreed price on the transaction. Before merging, guard Member 1’s inventory edits against reservations or owner changes while an accepted transaction references a listing. Extend organization archival to account for outstanding demand/transactions. If inventory reaches zero, marketplace already excludes it and inventory displays **Out of stock**.
5. Apply additional schema changes as a forward migration after schema version 2. Extend `openDatabase` so new and older databases run every applicable step in order. Test upgrades from v2 and preserve existing data and foreign keys.

## Validation, integration and QA

- Add demand and transaction repository, API, and browser tests. Cover invalid quantities and minor-unit prices, archived organizations, self-trade, unrelated demand, insufficient supply, concurrent acceptance, duplicate transitions, cancellation release, and fulfillment.
- Exercise the integrated journey from demand through match to offer, acceptance, and completion. Restart the app and confirm that reserved stock, transaction status, and demand status persist.
- Update application and workflow documentation. Run `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, and `node scripts/verify-browser.mjs`. Repeat responsive and keyboard QA before marking Cycle 1 complete.
