
import { z } from 'zod';
import { organizationInput } from '@/domain/contracts';
import { handle, json } from '@/server/api';
import { getDatabase, withWriteTransaction } from '@/server/database';
import { repository } from '@/server/repository';

type Context = { params: Promise<{ id: string }> };
export const runtime = 'nodejs';

export function GET(_request: Request, context: Context) {
  return handle(async () => json(repository().getOrganization((await context.params).id)));
}

export function PUT(request: Request, context: Context) {
  return handle(async () => {
    const { id } = await context.params;
    const input = organizationInput.parse(await request.json());
    const db = getDatabase();
    return withWriteTransaction(db, () => json(repository(db).updateOrganization(id, input)));
  });
}

export function PATCH(request: Request, context: Context) {
  return handle(async () => {
    const { id } = await context.params;
    const { archived } = z.object({ archived: z.boolean() }).parse(await request.json());
    const db = getDatabase();
    return withWriteTransaction(db, () => json(repository(db).setOrganizationArchived(id, archived)));
  });
}
