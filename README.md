# SupplyBridge
An intelligent B2B resource exchange platform connecting surplus inventory with business demand, developed using PSP and TSP methodologies.

## Run locally

Use Node.js 22.13 or newer and npm.

```sh
npm ci
npm run seed
npm run dev -- --hostname 127.0.0.1
```

Open [SupplyBridge](http://127.0.0.1:3000). For a production-mode run, use `npm run build` followed by `npm run start -- --hostname 127.0.0.1`. The seed command adds six fictional organizations and eight listings. Rerunning it preserves existing edits. By default the database is `data/supplybridge.sqlite`. Set `SUPPLYBRIDGE_DB_PATH` to keep a separate database. The database and its SQLite sidecar files are Git-ignored under `data/`.

## Foundation

- **Overview** shows current available inventory, total stock value, draft count, active organizations, and recent listing changes.
- **Inventory** supports creation, editing, draft publication, and soft archival. Archived listings can be restored by editing their status.
- **Organizations** supports creation, editing, archival, and restoration. Archive an organization's listings first.
- **Marketplace** supports multiple search terms, category and condition filters, price and quantity sorting, and a compatibility check with explainable results.

To try matching, select Northwood Textiles as buyer, enter `Corrugated cardboard` in Packaging, select `each`, enter a quantity of `120`, and optionally set the price limit to `180.00` ETB. The seeded Harborline cartons are listed at ETB 152.50 each.

This is a local demo workspace with shared edit access and ETB-only pricing. Prices in the API and SQLite are integer ETB minor units, with 100 minor units per birr. Compatibility uses normalized text equality for material and any supplied specification. Listing photos are supplied for demo records. Product uploads and account permissions are outside this delivery.

Opening a version 1 SQLite database upgrades it in place. Seed rows still carrying their original prices receive the new fictional ETB prices. Other legacy USD values use a one-time demo conversion of 150 ETB per USD. This fixed assumption applies only to saved legacy data. It is independent of current exchange rates.

## Verification and integration

```sh
npm test
npm run typecheck
npm run lint
npm run build
node scripts/verify-browser.mjs
```

The browser check uses Edge or Chrome on Windows, Playwright Chromium if installed (`npx playwright install chromium`), or the executable configured in `SUPPLYBRIDGE_BROWSER_PATH`. It uses an isolated SQLite file and writes screenshots to `evidence/`. See the [verification record](evidence/verification.md) for the observed results.

See the [Member 2 integration handoff](docs/member-2-integration.md) for routes, contracts, and lifecycle rules to implement. Cycle 1 acceptance requires both members' work to be integrated and tested.
