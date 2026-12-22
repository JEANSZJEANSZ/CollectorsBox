import { redirect } from '@sveltejs/kit';
import { DEFAULT_DECOR } from '#lib/shared/decor';
import { getEnv } from '#lib/server/env';
import { getStreak, listOwnItems, purgeExpired } from '#lib/server/items';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(302, '/login');
	const env = getEnv();
	// Trash older than 30 days is deleted for good (rows and images) whenever its owner opens the desk.
	await purgeExpired(env, locals.user.id).catch(() => {});
	const [items, streak] = await Promise.all([listOwnItems(env, locals.user.id), getStreak(env, locals.user.id)]);
	return { items, streak, decor: DEFAULT_DECOR };
};
