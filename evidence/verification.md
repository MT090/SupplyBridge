
# Cycle 1 foundation verification

Verified December 22, 2026 on Windows with Node.js 24.3.0, npm 11.8.0, Next.js 16.5.3, and Playwright driving installed Microsoft Edge.

| Check | Observed result |
| --- | --- |
| `npm test` | 9 passed, 0 failed. Covers shared schemas, organization safeguards, marketplace search and ordering, compatibility, integer ETB totals, exact ETB formatting, the one-time v1-to-v2 price migration, SQLite persistence and rollback, and future workflow table constraints. |
| `npm run lint` | Exit 0. |
| `npm run typecheck` | Exit 0. |
| `npm run build` | Exit 0. All application and API routes compiled. Node 24.3.0 emitted its experimental SQLite warning. |
| `node scripts/verify-browser.mjs` | Exit 0. Idempotent seed, ETB 2,249,967.50 dashboard stock value, marketplace controls, compatible lot and detail, organization create/edit/archive/restore, listing draft/edit/publish/archive, API validation and conflicts, mobile navigation, and four ETB screenshots. |
| Production restart | Edited listing retained quantity 145, available status, and ETB 275.50 per unit (`27550` minor units). The organization contact and identifier persisted. The browser check used a temporary SQLite file. |
| Existing local SQLite database | After migration, rerunning the seed added 0 organizations and 0 listings. Production returned HTTP 200 at http://127.0.0.1:3000 and the cartons listing returned `unitPriceMinor: 15250` (ETB 152.50). |
| Git exclusions | `git check-ignore` matched root and nested environment files, SQLite databases and sidecars, `node_modules/`, `.next/`, export output, generated type files, and sample key/certificate filenames. |

## Screenshots

- [Overview](dashboard.png), 1440 px wide.
- [Marketplace](marketplace.png), 1440 px wide.
- [Compatible lot](compatibility.png), 1440 px wide.
- [Mobile marketplace](marketplace-mobile.png), 390 px wide.

## Observed effort and issues

During Execution 01, the workspace clock recorded the initial scaffold files at 16:31:38 UTC and the verified local service at 16:49:26 UTC, an observed scaffold-to-service interval of 17 minutes 48 seconds. This is elapsed wall time, including tooling and verification. No PSP time or contribution attribution was entered.

The first production browser run exposed a rendering error on node:sqlite rows with null prototypes. Repository results now return ordinary objects, with an automated regression assertion. A subsequent browser run exposed a form label that included select options in automated name matching. Drawer fields now use explicit label associations. The final suite passed after both fixes.

The available brief and repository README were the specification inputs. The planning and main branches contained only the README. Open product limitations include shared local-demo access, fixed ETB pricing, illustrative seed imagery, and single-lot compatibility with exact normalized material/specification text and exact units. The legacy database upgrade uses a fixed fictional conversion of 150 ETB per USD for customized legacy amounts. Unchanged legacy seed prices move to the new fictional ETB price schedule. No remaining workflow defects were observed in the checks above.

Cycle 1 remains pending demand and transaction implementation, Member 2’s validation and integration tests, QA, documentation, and combined acceptance.
