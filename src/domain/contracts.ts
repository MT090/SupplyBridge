
import { z } from 'zod';
import { MAX_UNIT_PRICE_MINOR } from './money';

export const categories = ['Packaging', 'Metals', 'Textiles', 'Plastics', 'Construction', 'Electrical'] as const;
export const units = ['each', 'kg', 'tonne', 'pallet', 'roll', 'm'] as const;
export const conditions = ['New', 'Like new', 'Good'] as const;
export const listingStatuses = ['available', 'draft', 'archived'] as const;
export const demandStatuses = ['open', 'fulfilled', 'cancelled'] as const;
export const transactionStatuses = ['proposed', 'accepted', 'completed', 'cancelled'] as const;
export const sorts = ['newest', 'price-asc', 'price-desc', 'quantity-desc'] as const;
export const industries = ['Manufacturing', 'Packaging', 'Distribution', 'Construction', 'Textiles', 'Recycling', 'Other'] as const;

const label = (max: number) => z.string().trim().min(2).max(max);
const id = z.string().trim().min(1).max(80);
const quantity = z.number().int().min(1).max(1_000_000);
const money = z.number().int().min(0).max(MAX_UNIT_PRICE_MINOR);

export const organizationInput = z.object({
  name: label(80), industry: z.enum(industries), location: label(100),
  email: z.email().max(120).transform(value => value.toLowerCase()),
  description: z.string().trim().max(1000),
});

export const listingInput = z.object({
  organizationId: id, title: label(100), category: z.enum(categories),
  material: label(80), specification: z.string().trim().max(160),
  condition: z.enum(conditions), quantity, unit: z.enum(units),
  unitPriceMinor: money, description: label(1200), status: z.enum(listingStatuses),
});

export const marketplaceQuery = z.object({
  q: z.string().trim().max(120).default(''), category: z.enum(categories).optional(),
  condition: z.enum(conditions).optional(), organizationId: id.optional(),
  sort: z.enum(sorts).default('newest'),
});

export const demandInput = z.object({
  organizationId: id, title: label(100), category: z.enum(categories), material: label(80),
  specification: z.string().trim().max(160), quantity, unit: z.enum(units),
  maxUnitPriceMinor: money.nullable(), description: z.string().trim().max(1200),
});

export const transactionInput = z.object({
  demandId: id.nullable(), listingId: id, buyerOrganizationId: id,
  quantity, unitPriceMinor: money,
});

export type OrganizationInput = z.infer<typeof organizationInput>;
export type Organization = OrganizationInput & { id: string; archived: boolean; createdAt: string; updatedAt: string };
export type ListingInput = z.infer<typeof listingInput>;
export type Listing = ListingInput & {
  id: string; organizationName: string; location: string; image: string | null;
  createdAt: string; updatedAt: string;
};
export type MarketplaceQuery = z.infer<typeof marketplaceQuery>;
export type DemandInput = z.infer<typeof demandInput>;
export type DemandRequest = DemandInput & {
  id: string; status: (typeof demandStatuses)[number]; createdAt: string; updatedAt: string;
};
export type TransactionInput = z.infer<typeof transactionInput>;
export type Transaction = TransactionInput & {
  id: string; sellerOrganizationId: string; status: (typeof transactionStatuses)[number];
  createdAt: string; updatedAt: string;
};
export type Match = { listing: Listing; score: number; reasons: string[] };
export type ApiResponse<T> = { data: T };
export type ApiError = { error: { code: 'VALIDATION' | 'NOT_FOUND' | 'CONFLICT' | 'INTERNAL'; message: string; fields?: Record<string, string[]> } };
