import { getEnv } from '#lib/server/env';
import { guard, json, requireUser } from '#lib/server/http';
import { applyLayout } from '#lib/server/layout';
import { parseLayoutUpdates, ValidationError } from '#lib/server/validate';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, locals }) => {
	const user = requireUser(locals);
	return guard(async () => {
		let body: unknown;
		try {
			body = await request.json();
		} catch {
			throw new ValidationError('Expected JSON');
		}
		const updates = parseLayoutUpdates((body as { updates?: unknown })?.updates);
		return json(await applyLayout(getEnv(), user.id, updates));
	});
};
