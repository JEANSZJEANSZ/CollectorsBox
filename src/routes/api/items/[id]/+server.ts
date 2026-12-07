import { getEnv } from '#lib/server/env';
import { guard, json, requireUser } from '#lib/server/http';
import { trashItem, updateItem } from '#lib/server/items';
import { ValidationError } from '#lib/server/validate';
import type { RequestHandler } from './$types';

export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	const user = requireUser(locals);
	return guard(async () => {
		let patch: unknown;
		try {
			patch = await request.json();
		} catch {
			throw new ValidationError('Expected JSON');
		}
		if (typeof patch !== 'object' || patch === null) throw new ValidationError('Expected an object');
		return json({ item: await updateItem(getEnv(), user.id, params.id, patch as Record<string, unknown>) });
	});
};

export const DELETE: RequestHandler = async ({ params, locals }) => {
	const user = requireUser(locals);
	await guard(() => trashItem(getEnv(), user.id, params.id));
	return new Response(null, { status: 204 });
};
