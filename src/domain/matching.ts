
import type { DemandInput, Listing, Match } from './contracts';

const normalize = (value: string) => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

function compatible(listing: Listing, demand: DemandInput) {
  return listing.status === 'available'
    && listing.organizationId !== demand.organizationId
    && listing.category === demand.category
    && listing.unit === demand.unit
    && normalize(listing.material) === normalize(demand.material)
    && (!normalize(demand.specification) || normalize(listing.specification) === normalize(demand.specification))
    && listing.quantity >= demand.quantity
    && (demand.maxUnitPriceMinor === null || listing.unitPriceMinor <= demand.maxUnitPriceMinor);
}

export function findMatches(listings: Listing[], demand: DemandInput): Match[] {
  return listings.filter(listing => compatible(listing, demand)).map(listing => {
    const reasons = ['Category, material and unit match', 'Requested quantity available'];
    let score = 70;

    if (normalize(demand.specification)) {
      score += 15;
      reasons.push('Requested specification matches');
    }
    if (demand.maxUnitPriceMinor !== null) {
      const savings = demand.maxUnitPriceMinor === 0 ? 0 : 1 - listing.unitPriceMinor / demand.maxUnitPriceMinor;
      score += 5 + Math.round(savings * 10);
      reasons.push('Within unit price limit');
    }
    return { listing, score, reasons };
  }).sort((a, b) => b.score - a.score || a.listing.unitPriceMinor - b.listing.unitPriceMinor || a.listing.id.localeCompare(b.listing.id));
}
