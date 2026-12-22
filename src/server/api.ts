
import { ZodError } from 'zod';
import type { ApiError, ApiResponse } from '../domain/contracts';
import { BusinessError } from './repository';

export function json<T>(data: T, status = 200) {
  return Response.json({ data } satisfies ApiResponse<T>, { status });
}

export async function handle(action: () => Response | Promise<Response>) {
  try {
    return await action();
  } catch (error) {
    if (error instanceof ZodError) {
      const fields: Record<string, string[]> = {};
      for (const issue of error.issues) {
        (fields[issue.path.join('.') || '_form'] ??= []).push(issue.message);
      }
      return failure('VALIDATION', 'Check the submitted fields and try again.', 400, fields);
    }
    if (error instanceof SyntaxError) return failure('VALIDATION', 'Expected a JSON request body.', 400);
    if (error instanceof BusinessError) return failure(error.code, error.message, error.code === 'NOT_FOUND' ? 404 : 409);
    if (error instanceof Error && /UNIQUE constraint failed: organizations.name/.test(error.message)) {
      return failure('CONFLICT', 'An organization with this name already exists.', 409);
    }
    console.error(error);
    return failure('INTERNAL', 'SupplyBridge could not complete this request.', 500);
  }
}

function failure(code: ApiError['error']['code'], message: string, status: number, fields?: Record<string, string[]>) {
  return Response.json({ error: { code, message, fields } } satisfies ApiError, { status });
}
