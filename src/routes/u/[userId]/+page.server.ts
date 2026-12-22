import { redirect } from '@sveltejs/kit';
import { getDb } from '#lib/server/db/client';
import { getDecor } from '#lib/server/decor';
import { getEnv } from '#lib/server/env';
import { friendProfile } from '#lib/server/friends';
import { getStreak, listFriendItems } from '#lib/server/items';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals, setHeaders }) => {
	if (!locals.user) redirect(302, '/login');
	const env = getEnv();
	const items = await listFriendItems(env, locals.user.id, params.userId);
	const profile = items ? await friendProfile(getDb(env), locals.user.id, params.userId) : null;
	// A friend's desk must never be cached: unfriending or going private has to show on the next load.
	setHeaders({ 'cache-control': 'private, no-store' });
	if (!items || !profile) return { unavailable: true as const };
	const [streak, decor] = await Promise.all([getStreak(env, params.userId), getDecor(env, params.userId)]);
	return { unavailable: false as const, owner: profile, items, streak, decor };
};
