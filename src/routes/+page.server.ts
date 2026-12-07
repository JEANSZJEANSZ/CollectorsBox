import { redirect } from '@sveltejs/kit';
import { getEnv } from '#lib/server/env';
import { listOwnItems } from '#lib/server/items';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(302, '/login');
	return { items: await listOwnItems(getEnv(), locals.user.id) };
};
