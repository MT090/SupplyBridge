
import { categories, type Listing } from './contracts';

export function summarizeInventory(listings: Listing[]) {
  const live = listings.filter(listing => listing.status === 'available' && listing.quantity > 0);
  const mix = categories.map(category => {
    const group = live.filter(listing => listing.category === category);
    return { category, count: group.length, value: group.reduce((sum, listing) => sum + BigInt(listing.quantity) * BigInt(listing.unitPriceMinor), 0n) };
  }).filter(group => group.count > 0).sort((a, b) => a.value < b.value ? 1 : a.value > b.value ? -1 : 0);

  return {
    liveCount: live.length,
    draftCount: listings.filter(listing => listing.status === 'draft').length,
    totalValue: mix.reduce((sum, group) => sum + group.value, 0n),
    mix,
    recent: [...listings].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id)).slice(0, 5),
  };
}
