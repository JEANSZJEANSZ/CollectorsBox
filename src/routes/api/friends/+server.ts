import { getEnv } from '#lib/server/env';
import { listFriends } from '#lib/server/friends';
import { json, requireUser } from '#lib/server/http';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	const user = requireUser(locals);
	return json({ friends: await listFriends(getEnv(), user.id) });
};
