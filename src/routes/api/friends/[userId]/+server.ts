import { getDb } from '#lib/server/db/client';
import { getEnv } from '#lib/server/env';
import { unfriend } from '#lib/server/friends';
import { requireUser } from '#lib/server/http';
import type { RequestHandler } from './$types';

export const DELETE: RequestHandler = async ({ params, locals }) => {
	const user = requireUser(locals);
	await unfriend(getDb(getEnv()), user.id, params.userId);
	return new Response(null, { status: 204 });
};
