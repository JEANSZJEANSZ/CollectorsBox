import { getDb } from '#lib/server/db/client';
import { getEnv } from '#lib/server/env';
import { createInvite } from '#lib/server/friends';
import { json, requireUser } from '#lib/server/http';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals, url }) => {
	const user = requireUser(locals);
	return json(await createInvite(getDb(getEnv()), user.id, url.origin), { status: 201 });
};
