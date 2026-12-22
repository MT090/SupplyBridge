
'use client';

import { cloneElement, useEffect, useId, useRef, useState, type FormEvent, type ReactElement, type ReactNode } from 'react';
import { Archive, ArrowRight, Building2, MapPin, Pencil, Search, X } from 'lucide-react';
import { categories, conditions, industries, listingStatuses, units, type ApiError, type ApiResponse, type Listing, type Match, type Organization } from '@/domain/contracts';
import { number, etb } from '@/domain/format';
import { CURRENCY_CODE, MAX_UNIT_PRICE_BIRR, MINOR_UNITS_PER_BIRR } from '@/domain/money';
import { Empty, ProductImage, Status } from './shared';

type SaveProps = { onSaved: (message: string) => void; onBusy: (busy: boolean) => void };
type Errors = ApiError['error'];

export function Drawer({ title, close, busy, children }: { title: string; close: () => void; busy: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const headingId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  useEffect(() => {
    if (ref.current) ref.current.scrollTop = 0;
    heading.current?.focus();
  }, [title]);

  return <dialog ref={ref} className="drawer" aria-labelledby={headingId} aria-busy={busy}
    onCancel={event => { event.preventDefault(); if (!busy) close(); }}>
    <div className="drawer-heading"><h2 id={headingId} ref={heading} tabIndex={-1}>{title}</h2>
      <button className="icon-button" aria-label="Close dialog" disabled={busy} onClick={close}><X size={21} /></button></div>
    <div className="drawer-body">{children}</div>
  </dialog>;
}

async function write<T>(endpoint: string, method: string, body?: unknown) {
  const result = await fetch(endpoint, { method, headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const payload: ApiResponse<T> | ApiError = await result.json();
  if ('error' in payload) throw payload.error;
  if (!result.ok) throw new Error('Unexpected API response');
  return payload.data;
}

function useWrite(onBusy: SaveProps['onBusy']) {
  const [error, setError] = useState<Errors | null>(null);
  const [pending, setPending] = useState(false);

  async function run(action: () => Promise<void>) {
    if (pending) return;
    setError(null);
    setPending(true);
    onBusy(true);
    try { await action(); }
    catch (problem) {
      setError(problem && typeof problem === 'object' && 'code' in problem && 'message' in problem
        ? problem as Errors : { code: 'INTERNAL', message: 'Could not reach SupplyBridge. Try again.' });
    } finally { setPending(false); onBusy(false); }
  }
  return { error, pending, run };
}

function ErrorNotice({ error }: { error: Errors | null }) {
  if (!error) return null;
  return <div className="form-error" role="alert"><strong>{error.message}</strong>
    {error.fields && <ul>{Object.entries(error.fields).map(([field, issues]) => <li key={field}>
      {field === '_form' ? '' : `${field.replace(/([A-Z])/g, ' $1').toLowerCase()} — `}{issues.join('. ')}
    </li>)}</ul>}
  </div>;
}

function text(form: FormData, name: string) { return String(form.get(name) ?? ''); }

function Field({ label, children, wide = false }: { label: string; children: ReactElement<{ id?: string }>; wide?: boolean }) {
  const id = useId();
  return <div className={`field${wide ? ' wide' : ''}`}><label htmlFor={id}>{label}</label>{cloneElement(children, { id })}</div>;
}

function Options({ values }: { values: readonly string[] }) {
  return values.map(value => <option key={value} value={value}>{value}</option>);
}

function BuyerOrSeller({ organizations, name, label, selected }: { organizations: Organization[]; name: string; label: string; selected?: string }) {
  const choices = organizations.filter(item => !item.archived || item.id === selected);
  return <Field label={label} wide><select name={name} required defaultValue={selected ?? ''}>
    <option value="" disabled>Select an organization</option>
    {choices.map(item => <option key={item.id} value={item.id}>{item.name}{item.archived ? ' (archived)' : ''}</option>)}
  </select></Field>;
}

export function ListingForm({ listing, organizations, createOrganization, onSaved, onBusy }: SaveProps & {
  listing?: Listing; organizations: Organization[]; createOrganization: () => void;
}) {
  const { error, pending, run } = useWrite(onBusy);
  if (!listing && !organizations.some(item => !item.archived)) {
    return <Empty title="An organization is required" text="Create an organization to assign ownership of the listing."
      action={<button className="button primary" onClick={createOrganization}>Add organization</button>} />;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(async () => {
      const endpoint = listing ? `/api/inventory/${listing.id}` : '/api/inventory';
      await write<Listing>(endpoint, listing ? 'PUT' : 'POST', {
        organizationId: text(form, 'organizationId'), title: text(form, 'title'),
        category: text(form, 'category'), material: text(form, 'material'), specification: text(form, 'specification'),
        condition: text(form, 'condition'), quantity: Number(text(form, 'quantity')), unit: text(form, 'unit'),
        unitPriceMinor: Math.round(Number(text(form, 'unitPrice')) * MINOR_UNITS_PER_BIRR), description: text(form, 'description'), status: text(form, 'status'),
      });
      onSaved(listing ? 'Listing updated.' : 'Listing created.');
    });
  }

  return <form onSubmit={submit} className="drawer-form">
    <p className="drawer-intro">Available listings appear in the marketplace. Use Draft to hold inventory for review.</p>
    <ErrorNotice error={error} />
    <fieldset disabled={pending} className="form-grid">
      <BuyerOrSeller organizations={organizations} name="organizationId" label="Owning organization" selected={listing?.organizationId} />
      <Field label="Listing title" wide><input name="title" required minLength={2} maxLength={100} defaultValue={listing?.title} /></Field>
      <Field label="Category"><select name="category" defaultValue={listing?.category}><Options values={categories} /></select></Field>
      <Field label="Condition"><select name="condition" defaultValue={listing?.condition}><Options values={conditions} /></select></Field>
      <Field label="Material"><input name="material" required minLength={2} maxLength={80} defaultValue={listing?.material} /></Field>
      <Field label="Specification"><input name="specification" maxLength={160} defaultValue={listing?.specification} /></Field>
      <Field label="Quantity"><input type="number" name="quantity" required min={1} max={1_000_000} defaultValue={listing?.quantity} /></Field>
      <Field label="Unit"><select name="unit" defaultValue={listing?.unit}><Options values={units} /></select></Field>
      <Field label={`Unit price (${CURRENCY_CODE})`}><input type="number" name="unitPrice" required step="0.01" min={0} max={MAX_UNIT_PRICE_BIRR}
        defaultValue={listing ? (listing.unitPriceMinor / MINOR_UNITS_PER_BIRR).toFixed(2) : undefined} /></Field>
      <Field label="Status"><select name="status" defaultValue={listing?.status ?? 'draft'}>{listingStatuses.map(value => <option value={value} key={value}>
        {value[0].toUpperCase() + value.slice(1)}
      </option>)}</select></Field>
      <Field label="Description" wide><textarea name="description" required minLength={2} maxLength={1200} rows={4} defaultValue={listing?.description} /></Field>
    </fieldset>
    <div className="drawer-actions"><button className="button primary" disabled={pending}>{pending ? 'Saving…' : listing ? 'Save changes' : 'Create listing'}<ArrowRight size={17} /></button></div>
  </form>;
}

export function ListingDetails({ listing, manage, edit, onSaved, onBusy }: SaveProps & { listing: Listing; manage: boolean; edit: () => void }) {
  const { error, pending, run } = useWrite(onBusy);
  const [confirm, setConfirm] = useState(false);
  return <div className="listing-detail">
    <ProductImage listing={listing} />
    <div className="detail-title"><div><span>{listing.category}</span><h3>{listing.title}</h3></div><Status status={listing.status} quantity={listing.quantity} /></div>
    <div className="detail-location"><Building2 size={16} /> {listing.organizationName}<MapPin size={16} /> {listing.location}</div>
    <p>{listing.description}</p>
    <dl className="detail-grid">
      <div><dt>Quantity</dt><dd>{number.format(listing.quantity)} {listing.unit}</dd></div>
      <div><dt>Unit price</dt><dd>{etb(listing.unitPriceMinor)}</dd></div>
      <div><dt>Material</dt><dd>{listing.material}</dd></div>
      <div><dt>Condition</dt><dd>{listing.condition}</dd></div>
      <div><dt>Specification</dt><dd>{listing.specification || 'Unspecified'}</dd></div>
    </dl>
    <ErrorNotice error={error} />
    {manage && <div className="drawer-actions">
      <button className="button primary" onClick={edit} disabled={pending}><Pencil size={16} /> Edit listing</button>
      {listing.status !== 'archived' && !confirm && <button className="button secondary" onClick={() => setConfirm(true)}><Archive size={16} /> Archive</button>}
    </div>}
    {confirm && <div className="confirmation"><p>Archive this listing and remove it from the marketplace?</p>
      <div><button className="button secondary" disabled={pending} onClick={() => setConfirm(false)}>Keep listing</button>
        <button className="button primary" disabled={pending} onClick={() => void run(async () => {
          await write<Listing>(`/api/inventory/${listing.id}`, 'DELETE');
          onSaved('Listing archived.');
        })}>{pending ? 'Archiving…' : 'Archive listing'}</button></div>
    </div>}
  </div>;
}

export function OrganizationForm({ organization, onSaved, onBusy }: SaveProps & { organization?: Organization }) {
  const { error, pending, run } = useWrite(onBusy);
  const [confirm, setConfirm] = useState(false);
  const endpoint = organization ? `/api/organizations/${organization.id}` : '/api/organizations';

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const fields = Object.fromEntries(form);
    void run(async () => {
      await write<Organization>(endpoint, organization ? 'PUT' : 'POST', fields);
      onSaved(organization ? 'Organization updated.' : 'Organization created.');
    });
  }

  function toggleArchive() {
    if (!organization) return;
    void run(async () => {
      await write<Organization>(endpoint, 'PATCH', { archived: !organization.archived });
      onSaved(organization.archived ? 'Organization restored.' : 'Organization archived.');
    });
  }

  return <form onSubmit={submit} className="drawer-form">
    <p className="drawer-intro">Organization details appear alongside inventory in the marketplace.</p>
    <ErrorNotice error={error} />
    <fieldset className="form-grid" disabled={pending}>
      <Field label="Organization name" wide><input name="name" required minLength={2} maxLength={80} defaultValue={organization?.name} /></Field>
      <Field label="Industry"><select name="industry" defaultValue={organization?.industry}><Options values={industries} /></select></Field>
      <Field label="Location"><input name="location" required minLength={2} maxLength={100} defaultValue={organization?.location} placeholder="City, region" /></Field>
      <Field label="Contact email" wide><input type="email" name="email" required maxLength={120} defaultValue={organization?.email} /></Field>
      <Field label="Description" wide><textarea name="description" rows={4} maxLength={1000} defaultValue={organization?.description} /></Field>
    </fieldset>
    <div className="drawer-actions"><button className="button primary" disabled={pending}>{pending ? 'Working…' : organization ? 'Save changes' : 'Create organization'} <ArrowRight size={16} /></button>
      {organization && !confirm && <button type="button" className="button secondary" disabled={pending}
        onClick={() => organization.archived ? toggleArchive() : setConfirm(true)}>{organization.archived ? 'Restore organization' : 'Archive'}</button>}
    </div>
    {confirm && <div className="confirmation"><p>Archive this organization? Its listings must be archived first.</p>
      <div><button className="button secondary" type="button" disabled={pending} onClick={() => setConfirm(false)}>Keep organization</button>
        <button className="button primary" type="button" disabled={pending} onClick={toggleArchive}>Archive organization</button></div>
    </div>}
  </form>;
}

export function MatchForm({ organizations, inspect, onBusy }: { organizations: Organization[]; inspect: (id: string) => void; onBusy: SaveProps['onBusy'] }) {
  const { error, pending, run } = useWrite(onBusy);
  const [matches, setMatches] = useState<Match[] | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const price = text(form, 'maxPrice');
    setMatches(null);
    void run(async () => {
      setMatches(await write<Match[]>('/api/matches', 'POST', {
        organizationId: text(form, 'organizationId'), title: 'Marketplace compatibility check', description: '',
        category: text(form, 'category'), material: text(form, 'material'), specification: text(form, 'specification'),
        quantity: Number(text(form, 'quantity')), unit: text(form, 'unit'), maxUnitPriceMinor: price === '' ? null : Math.round(Number(price) * MINOR_UNITS_PER_BIRR),
      }));
    });
  }

  if (!organizations.some(item => !item.archived)) return <Empty title="An organization is required"
    text="Add an active buyer organization before checking compatibility." />;

  return <form className="drawer-form" onSubmit={submit}>
    <p className="drawer-intro">Check available lots against your required material, unit, quantity and optional price limit.</p>
    <ErrorNotice error={error} />
    <fieldset className="form-grid" disabled={pending}>
      <BuyerOrSeller organizations={organizations} name="organizationId" label="Buyer organization" />
      <Field label="Category"><select name="category"><Options values={categories} /></select></Field>
      <Field label="Material"><input name="material" required minLength={2} maxLength={80} placeholder="Corrugated cardboard" /></Field>
      <Field label="Specification (optional)" wide><input name="specification" maxLength={160} /></Field>
      <Field label="Required quantity"><input type="number" name="quantity" min={1} max={1_000_000} required /></Field>
      <Field label="Unit"><select name="unit"><Options values={units} /></select></Field>
      <Field label={`Max unit price (${CURRENCY_CODE}, optional)`} wide><input type="number" name="maxPrice" min={0} max={MAX_UNIT_PRICE_BIRR} step="0.01" /></Field>
    </fieldset>
    <div className="drawer-actions"><button className="button primary" disabled={pending}><Search size={17} />{pending ? 'Checking…' : 'Check compatibility'}</button></div>
    {matches && <section className="match-results" aria-live="polite"><h3>{matches.length} compatible {matches.length === 1 ? 'lot' : 'lots'}</h3>
      {!matches.length && <p>No available lot satisfies these requirements. Check the material, unit, specification, quantity or price limit.</p>}
      {matches.map(({ listing, score, reasons }) => <button key={listing.id} type="button" className="match-row" onClick={() => inspect(listing.id)}>
        <ProductImage listing={listing} small /><span><strong>{listing.title}</strong><small>{reasons.join(' · ')}</small></span><b>{score}/100</b>
      </button>)}
    </section>}
  </form>;
}
