
import Image from 'next/image';
import { Box, Cable, Layers3, PackageOpen, Shirt, Warehouse } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Listing } from '@/domain/contracts';

const categoryIcons = {
  Packaging: PackageOpen, Metals: Layers3, Textiles: Shirt, Plastics: Box,
  Construction: Warehouse, Electrical: Cable,
};

export function ProductImage({ listing, small = false }: { listing: Listing; small?: boolean }) {
  const Icon = categoryIcons[listing.category];
  const className = small ? 'product-image thumbnail' : 'product-image';
  return <span className={className} data-category={listing.category}>
    {listing.image ? <Image src={listing.image} alt="" fill sizes={small ? '44px' : '(max-width: 650px) 95vw, (max-width: 1000px) 45vw, 27vw'} /> : <Icon size={small ? 19 : 35} aria-hidden="true" />}
  </span>;
}

export function Status({ status, quantity }: { status: Listing['status']; quantity?: number }) {
  const soldOut = status === 'available' && quantity === 0;
  const label = soldOut ? 'Out of stock' : { available: 'Available', draft: 'Draft', archived: 'Archived' }[status];
  return <span className={`status ${soldOut ? 'archived' : status}`}><i />{label}</span>;
}

export function PageHeading({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="page-heading"><div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return <div className="empty"><PackageOpen size={28} /><h3>{title}</h3><p>{text}</p>{action}</div>;
}
