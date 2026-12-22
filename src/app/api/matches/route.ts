
import { demandInput } from '@/domain/contracts';
import { findMatches } from '@/domain/matching';
import { handle, json } from '@/server/api';
import { BusinessError, repository } from '@/server/repository';

export const runtime = 'nodejs';

export function POST(request: Request) {
  return handle(async () => {
    const demand = demandInput.parse(await request.json());
    const repo = repository();
    if (repo.getOrganization(demand.organizationId).archived) {
      throw new BusinessError('CONFLICT', 'Choose an active organization for this match.');
    }
    return json(findMatches(repo.marketplace({ q: '', category: demand.category, sort: 'newest' }), demand));
  });
}
