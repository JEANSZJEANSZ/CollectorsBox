import { error } from '@sveltejs/kit';
import { getDb } from '#lib/server/db/client';
import { getEnv } from '#lib/server/env';
import { friendProfile } from '#lib/server/friends';
import { json, requireUser } from '#lib/server/http';
import { listFriendItems } from '#lib/server/items';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, locals }) => {
	const viewer = requireUser(locals);
	const env = getEnv();
	const items = await listFriendItems(env, viewer.id, params.userId);
	const profile = items ? await friendProfile(getDb(env), viewer.id, params.userId) : null;
	if (!items || !profile) error(404, 'Not found');
	return json({ user: profile, items }, { headers: { 'cache-control': 'private, no-store' } });
};
