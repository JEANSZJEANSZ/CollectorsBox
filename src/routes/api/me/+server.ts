import { getEnv } from '#lib/server/env';
import { json, requireUser } from '#lib/server/http';
import { getStreak } from '#lib/server/items';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	const user = requireUser(locals);
	return json({ user, streak: await getStreak(getEnv(), user.id) });
};
