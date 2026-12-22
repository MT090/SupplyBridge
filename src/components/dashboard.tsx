
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Building2, CircleDollarSign, ClipboardList, Package } from 'lucide-react';
import type { Listing, Organization } from '@/domain/contracts';
import { dateLabel, number, etb } from '@/domain/format';
import { summarizeInventory } from '@/domain/overview';
import { Empty, PageHeading, ProductImage, Status } from './shared';

const shades = ['#278366', '#51a78a', '#83bea7', '#a8cfbc', '#c3dece', '#d7e9df'];

export function Dashboard({ inventory, organizations, inspect }: { inventory: Listing[]; organizations: Organization[]; inspect: (id: string) => void }) {
  const summary = summarizeInventory(inventory);
  const orgCount = organizations.filter(item => !item.archived).length;
  const metrics = [
    { title: 'Active listings', value: number.format(summary.liveCount), note: 'Available in marketplace', icon: Package },
    { title: 'Available stock value', value: etb(summary.totalValue, true), note: 'At current listing prices', icon: CircleDollarSign },
    { title: 'Organizations', value: number.format(orgCount), note: 'Active in this workspace', icon: Building2 },
    { title: 'Draft listings', value: number.format(summary.draftCount), note: 'Awaiting publication', icon: ClipboardList },
  ];

  return <>
    <PageHeading title="Workspace overview" description="Monitor surplus inventory and sourcing activity across your network." />
    <section className="overview-banner" aria-label="Marketplace overview">
      <div className="banner-content">
        <span className="banner-kicker"><i /> SURPLUS EXCHANGE</span>
        <h2>Supply across your network</h2>
        <p>{summary.liveCount === 1 ? '1 lot is' : `${number.format(summary.liveCount)} lots are`} available from suppliers in your workspace.</p>
        <Link className="button banner-button" href="/marketplace">Explore marketplace <ArrowUpRight size={16} /></Link>
      </div>
    </section>
    <section className="metrics" aria-label="Workspace metrics">
      {metrics.map(({ title, value, note, icon: Icon }) => <article className="metric" key={title}>
        <div className="metric-header"><span>{title}</span><span className="metric-icon"><Icon size={17} /></span></div>
        <strong>{value}</strong><small>{note}</small>
      </article>)}
    </section>
    <div className="dashboard-grid">
      <section className="panel activity">
        <div className="panel-heading"><div><h2>Recently updated</h2><p>Latest changes across surplus inventory</p></div>
          <Link className="text-link" href="/inventory">View inventory <ArrowRight size={15} /></Link>
        </div>
        {summary.recent.length ? <ul className="activity-list">{summary.recent.map(listing => <li key={listing.id}>
          <button className="activity-row" onClick={() => inspect(listing.id)}>
            <ProductImage listing={listing} small />
            <span className="activity-name"><strong>{listing.title}</strong><small>{listing.organizationName}</small></span>
            <Status status={listing.status} quantity={listing.quantity} /><time dateTime={listing.updatedAt}>{dateLabel(listing.updatedAt)}</time>
          </button>
        </li>)}</ul> : <Empty title="No inventory activity" text="Add your first listing to see updates here." />}
      </section>
      <section className="panel breakdown">
        <div className="panel-heading"><div><h2>Inventory mix</h2><p>Available stock value by category</p></div><span className="panel-icon"><LayersIcon /></span></div>
        {summary.totalValue > 0n ? <>
          <div className="stack-bar" aria-hidden="true">
            {summary.mix.filter(group => group.value > 0n).map(group => <span key={group.category}
              style={{ flexGrow: Number(group.value) / Number(summary.totalValue), background: shades[summary.mix.indexOf(group)] }} />)}
          </div>
          <ul className="mix-list">{summary.mix.map((group, index) => <li key={group.category}>
            <span className="mix-dot" aria-hidden="true" style={{ background: shades[index] }} />
            <span>{group.category}</span><strong>{etb(group.value, true)}</strong>
          </li>)}</ul>
        </> : <Empty title="No priced stock" text="Publish listings with a unit price to see the category breakdown." />}
      </section>
    </div>
  </>;
}

function LayersIcon() {
  return <svg width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path d="M3 15V9m5 6V5m5 10v-4m4 4V7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>;
}
