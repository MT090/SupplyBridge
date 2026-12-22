
import { randomUUID } from 'node:crypto';
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import type { Listing, ListingInput, MarketplaceQuery, Organization, OrganizationInput } from '../domain/contracts';
import { getDatabase } from './database';

export class BusinessError extends Error {
  constructor(public code: 'NOT_FOUND' | 'CONFLICT', message: string) { super(message); }
}

const orgFields = 'id, name, industry, location, email, description, archived, created_at AS createdAt, updated_at AS updatedAt';
const listingFields = `
  l.id, l.organization_id AS organizationId, o.name AS organizationName, o.location,
  l.title, l.category, l.material, l.specification, l.condition, l.quantity, l.unit,
  l.unit_price_minor AS unitPriceMinor, l.description, l.status, l.image,
  l.created_at AS createdAt, l.updated_at AS updatedAt
`;
const listingSource = 'FROM listings l JOIN organizations o ON o.id = l.organization_id';
const orderBy = {
  newest: 'l.created_at DESC', 'price-asc': 'l.unit_price_minor ASC',
  'price-desc': 'l.unit_price_minor DESC', 'quantity-desc': 'l.quantity DESC',
} satisfies Record<MarketplaceQuery['sort'], string>;

type OrgRow = Omit<Organization, 'archived'> & { archived: number };
const mapOrg = (row: OrgRow): Organization => ({ ...row, archived: Boolean(row.archived) });
const mapListing = (row: Listing): Listing => ({ ...row });
const escapeLike = (value: string) => value.replace(/[!%_]/g, '!$&');

export function repository(db: DatabaseSync = getDatabase()) {
  function getOrganization(id: string) {
    const row = db.prepare(`SELECT ${orgFields} FROM organizations WHERE id = ?`).get(id) as OrgRow | undefined;
    if (!row) throw new BusinessError('NOT_FOUND', 'Organization could not be found.');
    return mapOrg(row);
  }

  function getListing(id: string) {
    const row = db.prepare(`SELECT ${listingFields} ${listingSource} WHERE l.id = ?`).get(id) as Listing | undefined;
    if (!row) throw new BusinessError('NOT_FOUND', 'Listing could not be found.');
    return mapListing(row);
  }

  function requireListingOwner(id: string, status: ListingInput['status']) {
    if (getOrganization(id).archived && status !== 'archived') {
      throw new BusinessError('CONFLICT', 'Choose an active organization for this listing.');
    }
  }

  function ensureUniqueName(name: string, id: string) {
    if (db.prepare('SELECT id FROM organizations WHERE name = ? AND id <> ?').get(name, id)) {
      throw new BusinessError('CONFLICT', 'An organization with this name already exists.');
    }
  }

  function listInventory() {
    return (db.prepare(`SELECT ${listingFields} ${listingSource} ORDER BY l.created_at DESC, l.id ASC`).all() as Listing[]).map(mapListing);
  }

  return {
    getOrganization,
    getListing,
    listInventory,
    listOrganizations() {
      return (db.prepare(`SELECT ${orgFields} FROM organizations ORDER BY archived, name, id`).all() as OrgRow[]).map(mapOrg);
    },
    createOrganization(input: OrganizationInput, id = randomUUID().toString(), createdAt = new Date().toISOString()) {
      ensureUniqueName(input.name, id);
      db.prepare(`INSERT INTO organizations (id, name, industry, location, email, description, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(id, input.name, input.industry, input.location, input.email, input.description, createdAt, createdAt);
      return getOrganization(id);
    },
    updateOrganization(id: string, input: OrganizationInput) {
      getOrganization(id);
      ensureUniqueName(input.name, id);
      db.prepare(`UPDATE organizations SET name = ?, industry = ?, location = ?, email = ?, description = ?, updated_at = ?
        WHERE id = ?`).run(input.name, input.industry, input.location, input.email, input.description, new Date().toISOString(), id);
      return getOrganization(id);
    },
    setOrganizationArchived(id: string, archived: boolean) {
      getOrganization(id);
      if (archived && db.prepare("SELECT id FROM listings WHERE organization_id = ? AND status <> 'archived' LIMIT 1").get(id)) {
        throw new BusinessError('CONFLICT', 'Archive this organization’s inventory before archiving the organization.');
      }
      db.prepare('UPDATE organizations SET archived = ?, updated_at = ? WHERE id = ?').run(Number(archived), new Date().toISOString(), id);
      return getOrganization(id);
    },
    createListing(input: ListingInput, id = randomUUID().toString(), image: string | null = null, createdAt = new Date().toISOString()) {
      requireListingOwner(input.organizationId, input.status);
      db.prepare(`INSERT INTO listings (id, organization_id, title, category, material, specification, condition,
        quantity, unit, unit_price_minor, description, status, image, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(id, input.organizationId, input.title, input.category,
        input.material, input.specification, input.condition, input.quantity, input.unit, input.unitPriceMinor,
        input.description, input.status, image, createdAt, createdAt);
      return getListing(id);
    },
    updateListing(id: string, input: ListingInput) {
      const listing = getListing(id);
      const image = listing.category === input.category && listing.title === input.title && listing.material === input.material
        ? listing.image : null;
      requireListingOwner(input.organizationId, input.status);
      db.prepare(`UPDATE listings SET organization_id = ?, title = ?, category = ?, material = ?, specification = ?,
        condition = ?, quantity = ?, unit = ?, unit_price_minor = ?, description = ?, status = ?, image = ?, updated_at = ?
        WHERE id = ?`).run(input.organizationId, input.title, input.category, input.material, input.specification,
        input.condition, input.quantity, input.unit, input.unitPriceMinor, input.description, input.status, image,
        new Date().toISOString(), id);
      return getListing(id);
    },
    archiveListing(id: string) {
      getListing(id);
      db.prepare("UPDATE listings SET status = 'archived', updated_at = ? WHERE id = ?").run(new Date().toISOString(), id);
      return getListing(id);
    },
    marketplace({ q, category, condition, organizationId, sort }: MarketplaceQuery) {
      const where = ["l.status = 'available'", "l.quantity > 0", "o.archived = 0"];
      const parameters: SQLInputValue[] = [];

      for (const [field, value] of [['l.category', category], ['l.condition', condition], ['l.organization_id', organizationId]]) {
        if (value) { where.push(`${field} = ?`); parameters.push(value); }
      }
      for (const term of q.split(/\s+/).filter(Boolean)) {
        where.push("(l.title || ' ' || l.material || ' ' || l.specification || ' ' || l.category || ' ' || o.name || ' ' || o.location) LIKE ? ESCAPE '!'");
        parameters.push(`%${escapeLike(term)}%`);
      }
      return (db.prepare(`SELECT ${listingFields} ${listingSource} WHERE ${where.join(' AND ')}
        ORDER BY ${orderBy[sort]}, l.created_at DESC, l.id ASC`).all(...parameters) as Listing[]).map(mapListing);
    },
  };
}
