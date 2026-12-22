
'use client';

import { useState } from 'react';
import { ArrowUpRight, Building2, MapPin, Plus, Search } from 'lucide-react';
import { listingStatuses, type Listing, type Organization } from '@/domain/contracts';
import { dateLabel, number, etb } from '@/domain/format';
import { Empty, PageHeading, ProductImage, Status } from './shared';

export function Inventory({ listings, inspect, create }: { listings: Listing[]; inspect: (id: string) => void; create: () => void }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const filtered = listings.filter(item => (status === 'all' || item.status === status)
    && `${item.title} ${item.organizationName} ${item.material} ${item.category}`.toLowerCase().includes(search.trim().toLowerCase()));

  return <>
    <PageHeading title="Inventory" description="Manage your surplus listings from draft through archival."
      action={<button className="button primary" onClick={create}><Plus size={18} /> Add inventory</button>} />
    <section className="panel">
      <div className="management-toolbar">
        <label className="search"><Search size={18} /><input aria-label="Search inventory" placeholder="Search inventory" value={search} onChange={event => setSearch(event.target.value)} /></label>
        <label className="compact-field"><span>Status</span><select aria-label="Status" value={status} onChange={event => setStatus(event.target.value)}>
          <option value="all">All statuses</option>{listingStatuses.map(value => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
        </select></label>
      </div>
      {filtered.length === 0 ? <Empty title="No inventory found" text={listings.length ? 'Adjust the search or status filter.' : 'Add a listing to start tracking surplus inventory.'} />
        : <div className="table-wrap"><table><thead><tr><th scope="col">Listing</th><th scope="col">Status</th><th scope="col">Quantity</th>
          <th scope="col">Unit price</th><th scope="col">Updated</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{filtered.map(item => <tr key={item.id}>
            <td><button className="table-product" onClick={() => inspect(item.id)}><ProductImage listing={item} small /><span><strong>{item.title}</strong>
              <small>{item.organizationName}</small></span></button></td>
            <td><Status status={item.status} quantity={item.quantity} /></td><td>{number.format(item.quantity)} {item.unit}</td>
            <td>{etb(item.unitPriceMinor)}</td><td>{dateLabel(item.updatedAt)}</td>
            <td><button className="icon-button" aria-label={`Open ${item.title}`} onClick={() => inspect(item.id)}><ArrowUpRight size={18} /></button></td>
          </tr>)}</tbody></table></div>}
    </section>
  </>;
}

export function Organizations({ organizations, listings, edit, create }: { organizations: Organization[]; listings: Listing[]; edit: (id: string) => void; create: () => void }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const filtered = organizations.filter(item => (status === 'all' || item.archived === (status === 'archived'))
    && `${item.name} ${item.location} ${item.industry}`.toLowerCase().includes(search.trim().toLowerCase()));

  return <>
    <PageHeading title="Organizations" description="Maintain supplier and buyer profiles in your exchange network."
      action={<button className="button primary" onClick={create}><Plus size={18} /> Add organization</button>} />
    <div className="market-filters management-toolbar">
      <label className="search"><Search size={18} /><input aria-label="Search organizations" placeholder="Search organizations" value={search} onChange={event => setSearch(event.target.value)} /></label>
      <label className="compact-field"><span>Status</span><select aria-label="Organization status" value={status} onChange={event => setStatus(event.target.value)}>
        <option value="all">All statuses</option><option value="active">Active</option><option value="archived">Archived</option>
      </select></label>
    </div>
    {filtered.length ? <div className="organization-list panel">{filtered.map(item => {
      const count = listings.filter(listing => listing.organizationId === item.id && listing.status !== 'archived').length;
      return <button key={item.id} className="organization-row" onClick={() => edit(item.id)}>
        <span className="org-icon"><Building2 size={22} /></span><span className="org-name"><strong>{item.name}</strong><small>{item.industry}</small></span>
        <span className="org-location"><MapPin size={16} /> {item.location}</span>
        <span className="org-count">{count} {count === 1 ? 'listing' : 'listings'}</span>
        <span className={`status ${item.archived ? 'archived' : 'available'}`}><i />{item.archived ? 'Archived' : 'Active'}</span>
        <ArrowUpRight size={18} />
      </button>;
    })}</div> : <Empty title="No organizations found" text={organizations.length ? 'Try adjusting the search or filters.' : 'Add your first organization to list inventory.'} />}
  </>;
}
