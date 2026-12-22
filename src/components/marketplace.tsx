
'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRight, MapPin, Search, SlidersHorizontal } from 'lucide-react';
import { categories, conditions, type ApiResponse, type Listing, type MarketplaceQuery } from '@/domain/contracts';
import { number, etb } from '@/domain/format';
import { Empty, PageHeading, ProductImage } from './shared';

const defaults: MarketplaceQuery = { q: '', sort: 'newest' };
const sorts: { value: MarketplaceQuery['sort']; label: string }[] = [
  { value: 'newest', label: 'Newest first' }, { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' }, { value: 'quantity-desc', label: 'Highest quantity' },
];

export function Marketplace({ initial, inspect, match }: { initial: Listing[]; inspect: (id: string) => void; match: () => void }) {
  const [query, setQuery] = useState<MarketplaceQuery>(defaults);
  const [search, setSearch] = useState('');
  const [result, setResult] = useState<{ key: string; listings?: Listing[]; error?: boolean } | null>(null);
  const [retry, setRetry] = useState(0);
  const key = new URLSearchParams(Object.entries(query).filter((entry): entry is [string, string] => Boolean(entry[1]))).toString();
  const active = key !== 'sort=newest';
  const resultKey = `${key}|${retry}`;

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/marketplace?${key}`, { signal: controller.signal });
        if (!response.ok) throw new Error('Marketplace query failed');
        const body: ApiResponse<Listing[]> = await response.json();
        if (!controller.signal.aborted) setResult({ key: resultKey, listings: body.data });
      } catch {
        if (!controller.signal.aborted) setResult({ key: resultKey, error: true });
      }
    }, 180);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [active, key, resultKey, initial]);

  const listings = active ? result?.key === resultKey ? result.listings : undefined : initial;
  const failed = active && result?.key === resultKey && result.error;
  function reset() { setSearch(''); setQuery(defaults); }

  return <>
    <PageHeading title="Marketplace" description="Find available surplus stock from suppliers across your network."
      action={<button className="button secondary" onClick={match}><SlidersHorizontal size={17} /> Find compatible stock</button>} />
    <div className="market-filters">
      <form className="filter-line" onSubmit={event => { event.preventDefault(); setQuery({ ...query, q: search.trim() }); }}>
        <label className="search"><Search size={19} /><input aria-label="Search marketplace" placeholder="Search materials, suppliers or products" maxLength={120}
          value={search} onChange={event => { setSearch(event.target.value); setQuery({ ...query, q: event.target.value.trim() }); }} /></label>
        <label className="compact-field"><span>Condition</span><select aria-label="Condition" value={query.condition ?? ''} onChange={event => setQuery({
          ...query, condition: (event.target.value || undefined) as MarketplaceQuery['condition'],
        })}><option value="">Any condition</option>{conditions.map(value => <option key={value}>{value}</option>)}</select></label>
        <label className="compact-field"><span>Sort by</span><select aria-label="Sort by" value={query.sort}
          onChange={event => setQuery({ ...query, sort: event.target.value as MarketplaceQuery['sort'] })}>
          {sorts.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select></label>
      </form>
      <div className="category-tabs" aria-label="Categories">
        <button aria-pressed={!query.category} onClick={() => setQuery({ ...query, category: undefined })}>All materials</button>
        {categories.map(category => <button key={category} aria-pressed={query.category === category} onClick={() => setQuery({ ...query, category })}>{category}</button>)}
      </div>
    </div>
    <div className="results-heading">
      <p role="status">{failed ? 'Results unavailable' : listings ? `${listings.length} ${listings.length === 1 ? 'listing' : 'listings'}` : 'Searching…'}</p>
      {active && <button className="plain-button" onClick={reset}>Clear filters</button>}
    </div>
    {failed ? <Empty title="Marketplace could not load" text="Try the search again." action={<button className="button secondary" onClick={() => setRetry(retry + 1)}>Retry</button>} />
      : listings && (listings.length ? <div className="listing-grid">{listings.map(listing => <article key={listing.id} className="listing-card">
        <button className="listing-button" onClick={() => inspect(listing.id)}>
          <ProductImage listing={listing} />
          <div className="listing-content">
            <div className="listing-tags"><span>{listing.category}</span><small>{listing.condition}</small></div>
            <h2>{listing.title}</h2>
            <p><MapPin size={14} />{listing.location} <span className="location-divider">·</span> {listing.organizationName}</p>
            <div className="listing-foot"><span><strong>{etb(listing.unitPriceMinor)}</strong> / {listing.unit}</span><span className="listing-stock">{number.format(listing.quantity)} available</span><ArrowUpRight size={18} /></div>
          </div>
        </button>
      </article>)}</div> : <Empty title="No listings found" text="Try a different search or adjust the filters."
        action={active && <button className="button secondary" onClick={reset}>Clear filters</button>} />)}
  </>;
}
