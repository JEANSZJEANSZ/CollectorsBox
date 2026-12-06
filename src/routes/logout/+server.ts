import { redirect } from '@sveltejs/kit';
import { deleteSessionCookie, invalidateSession } from '#lib/server/auth/session';
import { getEnv } from '#lib/server/env';
import { getDb } from '#lib/server/db/client';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals, cookies }) => {
	if (locals.session) await invalidateSession(getDb(getEnv()), locals.session.id);
	deleteSessionCookie(cookies);
	redirect(303, '/login');
};
