import { getEnv } from '#lib/server/env';
import { json, requireUser } from '#lib/server/http';
import { listTrash } from '#lib/server/items';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	const user = requireUser(locals);
	return json({ items: await listTrash(getEnv(), user.id) });
};
