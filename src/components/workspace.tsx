
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import type { Listing, Organization } from '@/domain/contracts';
import { Shell, type View } from './shell';
import { Dashboard } from './dashboard';
import { Inventory, Organizations } from './management';
import { Marketplace } from './marketplace';
import { Drawer, ListingDetails, ListingForm, MatchForm, OrganizationForm } from './workflows';

type Pane = { type: 'details' | 'listing' | 'organization'; id?: string } | { type: 'match' };

export function Workspace({ view, organizations, inventory }: { view: View; organizations: Organization[]; inventory: Listing[] }) {
  const router = useRouter();
  const [pane, setPane] = useState<Pane | null>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const listing = pane && 'id' in pane ? inventory.find(item => item.id === pane.id) : undefined;
  const organization = pane && 'id' in pane ? organizations.find(item => item.id === pane.id) : undefined;
  const inspect = (id: string) => setPane({ type: 'details', id });
  const newListing = () => setPane({ type: 'listing' });
  const newOrganization = () => setPane({ type: 'organization' });

  function onSaved(message: string) {
    setPane(null);
    setNotice(message);
    router.refresh();
  }

  const title = pane?.type === 'match' ? 'Find compatible stock'
    : pane?.type === 'details' ? 'Listing details'
    : pane?.type === 'organization' ? organization ? 'Organization details' : 'New organization'
    : listing ? 'Edit listing' : 'New listing';

  return <Shell view={view} addListing={newListing}>
    {view === 'dashboard' && <Dashboard inventory={inventory} organizations={organizations} inspect={inspect} />}
    {view === 'marketplace' && <Marketplace initial={inventory} inspect={inspect} match={() => setPane({ type: 'match' })} />}
    {view === 'inventory' && <Inventory listings={inventory} inspect={inspect} create={newListing} />}
    {view === 'organizations' && <Organizations organizations={organizations} listings={inventory}
      edit={id => setPane({ type: 'organization', id })} create={newOrganization} />}
    {notice && <div className="toast" role="status"><Check size={17} />{notice}<button className="plain-button" onClick={() => setNotice('')}>Dismiss</button></div>}
    {pane && <Drawer title={title} close={() => setPane(null)} busy={busy}>
      {pane.type === 'details' && listing && <ListingDetails listing={listing} manage={view !== 'marketplace'}
        edit={() => setPane({ type: 'listing', id: listing.id })} onSaved={onSaved} onBusy={setBusy} />}
      {pane.type === 'listing' && <ListingForm key={listing?.id ?? 'new'} listing={listing} organizations={organizations}
        createOrganization={newOrganization} onSaved={onSaved} onBusy={setBusy} />}
      {pane.type === 'organization' && <OrganizationForm key={organization?.id ?? 'new'} organization={organization} onSaved={onSaved} onBusy={setBusy} />}
      {pane.type === 'match' && <MatchForm organizations={organizations} inspect={inspect} onBusy={setBusy} />}
    </Drawer>}
  </Shell>;
}
