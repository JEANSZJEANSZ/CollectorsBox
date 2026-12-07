import { getEnv } from '#lib/server/env';
import { guard, json, requireUser } from '#lib/server/http';
import { restoreItem } from '#lib/server/items';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ params, locals }) => {
	const user = requireUser(locals);
	return guard(async () => json({ item: await restoreItem(getEnv(), user.id, params.id) }));
};
