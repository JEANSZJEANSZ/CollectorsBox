import { redirect } from '@sveltejs/kit';
import { decodeIdToken } from 'arctic';
import { getEnv } from '#lib/server/env';
import { getGoogle } from '#lib/server/auth/google';
import { createSession, generateSessionToken, setSessionCookie } from '#lib/server/auth/session';
import { resolveLogin } from '#lib/server/auth/signup';
import { getDb } from '#lib/server/db/client';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies, url }) => {
	const env = getEnv();
	const code = url.searchParams.get('code');
	const state = url.searchParams.get('state');
	const savedState = cookies.get('cb_oauth_state');
	const verifier = cookies.get('cb_oauth_verifier');
	cookies.delete('cb_oauth_state', { path: '/' });
	cookies.delete('cb_oauth_verifier', { path: '/' });
	if (!code || !state || !savedState || !verifier || state !== savedState) {
		redirect(302, '/login?error=oauth_failed');
	}

	let claims: Record<string, unknown>;
	try {
		const tokens = await getGoogle(env, url.origin).validateAuthorizationCode(code, verifier);
		claims = decodeIdToken(tokens.idToken()) as Record<string, unknown>;
	} catch {
		redirect(302, '/login?error=oauth_failed');
	}
	if (claims.email_verified !== true || typeof claims.sub !== 'string' || typeof claims.email !== 'string') {
		redirect(302, '/login?error=oauth_failed');
	}

	const db = getDb(env);
	const result = await resolveLogin(
		db,
		{
			sub: claims.sub,
			email: claims.email,
			name: typeof claims.name === 'string' ? claims.name : claims.email,
			picture: typeof claims.picture === 'string' ? claims.picture : null
		},
		cookies.get('cb_invite') ?? null,
		env.OWNER_EMAIL
	);
	if (!result.ok) redirect(302, `/login?error=${result.reason}`);

	const pendingInvite = result.created ? null : cookies.get('cb_invite');
	cookies.delete('cb_invite', { path: '/' });
	const token = generateSessionToken();
	const session = await createSession(db, token, result.userId);
	setSessionCookie(cookies, token, session.expiresAt);
	// An existing user who followed an invite link gets the invite offered, not silently dropped.
	redirect(302, pendingInvite ? `/invite/${encodeURIComponent(pendingInvite)}` : '/');
};
