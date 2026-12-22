
import { repository } from '@/server/repository';
import { Workspace } from './workspace';
import type { View } from './shell';

export function WorkspacePage({ view }: { view: View }) {
  const repo = repository();
  return <Workspace view={view} organizations={repo.listOrganizations()}
    inventory={view === 'marketplace' ? repo.marketplace({ q: '', sort: 'newest' }) : repo.listInventory()} />;
}
