import { redirect } from '@sveltejs/kit';
import { getEnv } from '#lib/server/env';
import { getStreak, listOwnItems } from '#lib/server/items';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(302, '/login');
	const env = getEnv();
	const [items, streak] = await Promise.all([listOwnItems(env, locals.user.id), getStreak(env, locals.user.id)]);
	return { items, streak };
};
