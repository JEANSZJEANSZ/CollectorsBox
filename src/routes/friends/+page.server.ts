import { redirect } from '@sveltejs/kit';
import { getEnv } from '#lib/server/env';
import { listFriends } from '#lib/server/friends';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(302, '/login');
	return { friends: await listFriends(getEnv(), locals.user.id) };
};
