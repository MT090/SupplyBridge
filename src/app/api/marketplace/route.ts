
import { marketplaceQuery } from '@/domain/contracts';
import { handle, json } from '@/server/api';
import { repository } from '@/server/repository';

export const runtime = 'nodejs';

export function GET(request: Request) {
  return handle(() => {
    const query = marketplaceQuery.parse(Object.fromEntries(new URL(request.url).searchParams));
    return json(repository().marketplace(query));
  });
}
