import { fail, redirect } from '@sveltejs/kit';
import { dev } from '$app/env';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { getEnv } from '#lib/server/env';
import { getDb } from '#lib/server/db/client';
import { invites, users } from '#lib/server/db/schema';
import { acceptInvite } from '#lib/server/friends';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals, cookies }) => {
	if (!locals.user) {
		cookies.set('cb_invite', params.code, {
			path: '/',
			httpOnly: true,
			secure: !dev,
			sameSite: 'lax',
			maxAge: 7 * 86400
		});
		redirect(302, '/login');
	}
	const db = getDb(getEnv());
	const row = (
		await db
			.select({ name: users.displayName })
			.from(invites)
			.innerJoin(users, eq(users.id, invites.createdBy))
			.where(
				and(eq(invites.code, params.code), isNull(invites.usedBy), gt(invites.expiresAt, Date.now()))
			)
	)[0];
	return { code: params.code, inviterName: row?.name ?? null };
};

export const actions: Actions = {
	accept: async ({ params, locals }) => {
		if (!locals.user) redirect(302, '/login');
		const result = await acceptInvite(getDb(getEnv()), locals.user.id, params.code);
		if (!result.ok) {
			return fail(400, {
				message: result.reason === 'self' ? "That's your own invite link." : 'That invite link has expired or was already used.'
			});
		}
		redirect(303, '/friends');
	}
};
