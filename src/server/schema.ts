
export const schema = `
  CREATE TABLE organizations (
    id TEXT PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE UNIQUE,
    industry TEXT NOT NULL, location TEXT NOT NULL, email TEXT NOT NULL, description TEXT NOT NULL,
    archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  ) STRICT;

  CREATE TABLE listings (
    id TEXT PRIMARY KEY,
    organization_id TEXT NOT NULL REFERENCES organizations(id),
    title TEXT NOT NULL, category TEXT NOT NULL, material TEXT NOT NULL, specification TEXT NOT NULL,
    condition TEXT NOT NULL, quantity INTEGER NOT NULL CHECK (quantity >= 0),
    unit TEXT NOT NULL, unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
    description TEXT NOT NULL, status TEXT NOT NULL CHECK (status IN ('available', 'draft', 'archived')),
    image TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  ) STRICT;

  CREATE TABLE demand_requests (
    id TEXT PRIMARY KEY, organization_id TEXT NOT NULL REFERENCES organizations(id),
    title TEXT NOT NULL, category TEXT NOT NULL, material TEXT NOT NULL, specification TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0), unit TEXT NOT NULL,
    max_unit_price_cents INTEGER CHECK (max_unit_price_cents >= 0), description TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'fulfilled', 'cancelled')),
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  ) STRICT;

  CREATE TABLE transactions (
    id TEXT PRIMARY KEY, demand_id TEXT REFERENCES demand_requests(id),
    listing_id TEXT NOT NULL REFERENCES listings(id),
    buyer_organization_id TEXT NOT NULL REFERENCES organizations(id),
    seller_organization_id TEXT NOT NULL REFERENCES organizations(id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
    status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed', 'accepted', 'completed', 'cancelled')),
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
    CHECK (buyer_organization_id <> seller_organization_id)
  ) STRICT;

  CREATE INDEX listings_market ON listings(status, category, created_at);
  CREATE INDEX listings_organization ON listings(organization_id);
  CREATE INDEX demand_organization ON demand_requests(organization_id);
  CREATE INDEX transactions_listing ON transactions(listing_id);
  CREATE INDEX transactions_demand ON transactions(demand_id);
  PRAGMA user_version = 1;
`;
