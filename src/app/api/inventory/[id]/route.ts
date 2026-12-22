
import { listingInput } from '@/domain/contracts';
import { handle, json } from '@/server/api';
import { getDatabase, withWriteTransaction } from '@/server/database';
import { repository } from '@/server/repository';

type Context = { params: Promise<{ id: string }> };
export const runtime = 'nodejs';

export function GET(_request: Request, context: Context) {
  return handle(async () => json(repository().getListing((await context.params).id)));
}

export function PUT(request: Request, context: Context) {
  return handle(async () => {
    const { id } = await context.params;
    const input = listingInput.parse(await request.json());
    const db = getDatabase();
    return withWriteTransaction(db, () => json(repository(db).updateListing(id, input)));
  });
}

export function DELETE(_request: Request, context: Context) {
  return handle(async () => {
    const { id } = await context.params;
    const db = getDatabase();
    return withWriteTransaction(db, () => json(repository(db).archiveListing(id)));
  });
}
