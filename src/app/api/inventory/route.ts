
import { listingInput } from '@/domain/contracts';
import { handle, json } from '@/server/api';
import { getDatabase, withWriteTransaction } from '@/server/database';
import { repository } from '@/server/repository';

export const runtime = 'nodejs';

export function GET() {
  return handle(() => json(repository().listInventory()));
}

export function POST(request: Request) {
  return handle(async () => {
    const input = listingInput.parse(await request.json());
    const db = getDatabase();
    return withWriteTransaction(db, () => json(repository(db).createListing(input), 201));
  });
}
