import { error, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { dev } from '$app/env';
import { getEnv } from '#lib/server/env';
import { createSession, generateSessionToken, setSessionCookie } from '#lib/server/auth/session';
import { getDb } from '#lib/server/db/client';
import { users } from '#lib/server/db/schema';
import type { RequestHandler } from './$types';

/** Test-only login. 404 unless running the dev server with DEV_LOGIN=1. */
export const GET: RequestHandler = async ({ url, cookies }) => {
	const env = getEnv();
	if (!dev || env.DEV_LOGIN !== '1') error(404, 'Not found');
	const name = (url.searchParams.get('as') ?? '').trim().slice(0, 60);
	if (!name) error(400, 'Missing ?as=');

	const db = getDb(env);
	const sub = `dev:${name}`;
	let user = (await db.select().from(users).where(eq(users.googleSub, sub)))[0];
	if (!user) {
		const row = {
			id: crypto.randomUUID(),
			googleSub: sub,
			email: `${name.replace(/\W+/g, '-')}@dev.test`,
			displayName: name,
			createdAt: Date.now()
		};
		await db.insert(users).values(row);
		user = { ...row, avatarUrl: null, timezone: 'UTC', longestStreak: 0 };
	}
	const token = generateSessionToken();
	const session = await createSession(db, token, user.id);
	setSessionCookie(cookies, token, session.expiresAt);
	redirect(302, '/');
};
