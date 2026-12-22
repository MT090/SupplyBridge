
import Link from 'next/link';
import { ArrowUpRight, Building2, ChevronRight, CircleDot, LayoutDashboard, Package, Store } from 'lucide-react';
import type { ReactNode } from 'react';

export const workspaceViews = [
  { id: 'dashboard', href: '/', label: 'Overview', icon: LayoutDashboard },
  { id: 'marketplace', href: '/marketplace', label: 'Marketplace', icon: Store },
  { id: 'inventory', href: '/inventory', label: 'Inventory', icon: Package },
  { id: 'organizations', href: '/organizations', label: 'Organizations', icon: Building2 },
] as const;
export type View = (typeof workspaceViews)[number]['id'];

function Brand() {
  return <Link href="/" className="brand" aria-label="SupplyBridge overview">
    <span className="brand-mark"><svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M4 17h8l5-8h11M4 23h11l5-8h8M7 13v13m18-20v12" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg></span><span>Supply<span>Bridge</span></span>
  </Link>;
}

export function Shell({ view, children, addListing }: { view: View; children: ReactNode; addListing: () => void }) {
  const current = workspaceViews.find(item => item.id === view)!;
  return <div className="app-shell">
    <a href="#main-content" className="skip-link">Skip to content</a>
    <aside className="sidebar">
      <Brand />
      <div className="nav-caption">WORKSPACE</div>
      <nav aria-label="Workspace">
        {workspaceViews.map(({ id, href, label, icon: Icon }) =>
          <Link key={id} href={href} className={view === id ? 'nav-link selected' : 'nav-link'} aria-current={view === id ? 'page' : undefined}>
            <Icon size={18} /><span>{label}</span>
          </Link>)}
      </nav>
      <div className="sidebar-footer">
        <div className="workspace-emblem"><Building2 size={17} /></div>
        <div><strong>SupplyBridge Exchange</strong><small>Demo workspace</small></div>
      </div>
    </aside>
    <div className="main-shell">
      <header className="topbar">
        <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={14} /><strong>{current.label}</strong></div>
        <div className="top-actions">
          <span className="environment"><CircleDot size={13} /> Demo workspace</span>
          <button className="button primary" onClick={addListing}><span>New listing</span><ArrowUpRight size={16} /></button>
        </div>
      </header>
      <main id="main-content" className="main-content">{children}</main>
    </div>
  </div>;
}
