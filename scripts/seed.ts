
import { listingInput, organizationInput, type ListingInput, type OrganizationInput } from '../src/domain/contracts';
import { openDatabase, withWriteTransaction } from '../src/server/database';
import { demoPrices } from '../src/server/demo-prices';
import { repository } from '../src/server/repository';

const businesses: [string, OrganizationInput][] = [
  ['harborline', { name: 'Harborline Supply Co.', industry: 'Packaging', location: 'Portland, OR', email: 'ops@harborline.example', description: 'Regional packaging and warehouse consumables supplier serving the Pacific Northwest.' }],
  ['meridian', { name: 'Meridian Alloy Works', industry: 'Manufacturing', location: 'Tacoma, WA', email: 'inventory@meridian.example', description: 'Independent processor and distributor of aluminum sheet and metal offcuts.' }],
  ['northwood', { name: 'Northwood Textiles', industry: 'Textiles', location: 'Spokane, WA', email: 'stock@northwood.example', description: 'Industrial fabric mill supplying canvas and technical fabric to regional manufacturers.' }],
  ['cascadia', { name: 'Cascadia Reuse', industry: 'Recycling', location: 'Salem, OR', email: 'stock@cascadia.example', description: 'Reusable transport packaging and materials recovery for regional distribution operations.' }],
  ['fieldstone', { name: 'Fieldstone Materials', industry: 'Construction', location: 'Eugene, OR', email: 'warehouse@fieldstone.example', description: 'Building products distributor specializing in lumber and workshop supplies.' }],
  ['relay', { name: 'Relay Industrial', industry: 'Distribution', location: 'Vancouver, WA', email: 'team@relay.example', description: 'Electrical and maintenance supply wholesaler for manufacturing and logistics teams.' }],
];

type SeedListing = [keyof typeof demoPrices, string, string, ListingInput['category'], string, string, ListingInput['condition'], number, ListingInput['unit'], string, ListingInput['status']?];
const listings: SeedListing[] = [
  ['corrugated', 'harborline', 'Corrugated shipping cartons', 'Packaging', 'Corrugated cardboard', '24 × 16 × 12 in · Double wall', 'New', 2400, 'each', 'Unbranded double-wall cartons from a completed packaging run. Flat-packed and stored indoors.'],
  ['aluminum', 'meridian', '5052 aluminum sheet stock', 'Metals', 'Aluminum 5052', '5052-H32 · 2 mm', 'New', 360, 'kg', 'Mill-finish aluminum sheets with protective interleaving. Full heat-lot information is available from the supplier.'],
  ['canvas', 'northwood', 'Industrial cotton canvas rolls', 'Textiles', 'Cotton canvas', '12 oz · 60 in wide', 'Like new', 84, 'roll', 'Uncoated olive canvas from a discontinued production run. Rolls are individually wrapped.'],
  ['totes', 'cascadia', 'Stackable warehouse totes', 'Plastics', 'HDPE', '55 L · Nest and stack', 'Good', 320, 'each', 'Reusable HDPE totes with intact handles and nesting edges. Suitable for dry goods and parts.'],
  ['pine', 'fieldstone', 'Kiln-dried pine boards', 'Construction', 'Pine', '2 × 4 in · 8 ft', 'New', 600, 'each', 'Bundled, indoors-stored dimensional pine boards. Pickup from the supplier’s Eugene warehouse.'],
  ['cable', 'relay', 'Industrial extension cable', 'Electrical', 'Copper', '12 AWG · 3 conductor', 'New', 490, 'm', 'Bulk orange-jacketed cable left over from a warehouse fit-out. Supplied on a single reel.'],
  ['carton-draft', 'harborline', 'Small mailer carton batch', 'Packaging', 'Corrugated cardboard', '12 × 8 × 4 in', 'New', 450, 'each', 'Pending stock reconciliation and publication.', 'draft'],
  ['rail-draft', 'meridian', 'Aluminum extrusion offcuts', 'Metals', 'Aluminum 6061', '6061-T6 · Mixed lengths', 'Good', 110, 'kg', 'Short lengths sorted by alloy and ready for inspection.', 'draft'],
];

const images: Partial<Record<ListingInput['category'], string>> = {
  Packaging: '/images/cartons.webp', Metals: '/images/aluminum.webp', Textiles: '/images/canvas.webp',
  Plastics: '/images/totes.webp', Construction: '/images/pine.webp', Electrical: '/images/cable.webp',
};

const db = openDatabase();
try {
  const counts = withWriteTransaction(db, () => {
    const repo = repository(db);
    let organizations = 0;
    let inventory = 0;
    for (const [id, input] of businesses) {
      if (db.prepare('SELECT 1 FROM organizations WHERE id = ? OR name = ?').get(id, input.name)) continue;
      repo.createOrganization(organizationInput.parse(input), id);
      organizations++;
    }
    const base = Date.now();
    for (const [index, [id, organizationId, title, category, material, specification, condition, quantity, unit, description, status = 'available']] of listings.entries()) {
      if (db.prepare('SELECT 1 FROM listings WHERE id = ?').get(id)) continue;
      if (!db.prepare('SELECT 1 FROM organizations WHERE id = ? AND archived = 0').get(organizationId)) continue;
      const input = listingInput.parse({ organizationId, title, category, material, specification, condition, quantity, unit,
        unitPriceMinor: demoPrices[id].etbMinor, description, status });
      const image = status === 'available' ? images[category] ?? null : null;
      repo.createListing(input, id, image, new Date(base - index * 86_400_000).toISOString());
      inventory++;
    }
    return { organizations, inventory };
  });
  console.log(`Demo seed added ${counts.organizations} organizations and ${counts.inventory} listings.`);
} finally {
  db.close();
}
