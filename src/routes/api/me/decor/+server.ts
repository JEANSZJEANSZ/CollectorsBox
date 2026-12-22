import { getDecor, saveDecor } from '#lib/server/decor';
import { getEnv } from '#lib/server/env';
import { guard, json, requireUser } from '#lib/server/http';
import { ValidationError } from '#lib/server/validate';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	const user = requireUser(locals);
	return json({ decor: await getDecor(getEnv(), user.id) });
};

export const PUT: RequestHandler = async ({ locals, request }) => {
	const user = requireUser(locals);
	return guard(async () => {
		const raw: unknown = await request.json().catch(() => null);
		if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new ValidationError('decor must be an object');
		return json({ decor: await saveDecor(getEnv(), user.id, raw) });
	});
};
