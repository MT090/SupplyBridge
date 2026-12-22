
import { notFound } from 'next/navigation';
import { WorkspacePage } from '@/components/workspace-page';
import { workspaceViews } from '@/components/shell';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ view: string }> };

export async function generateMetadata({ params }: Props) {
  const { view } = await params;
  return { title: workspaceViews.find(item => item.id === view)?.label ?? 'Workspace' };
}

export default async function Page({ params }: Props) {
  const { view } = await params;
  if (view !== 'marketplace' && view !== 'inventory' && view !== 'organizations') notFound();
  return <WorkspacePage view={view} />;
}
