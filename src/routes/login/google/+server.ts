import { redirect } from '@sveltejs/kit';
import { generateCodeVerifier, generateState } from 'arctic';
import { dev } from '$app/env';
import { getEnv } from '#lib/server/env';
import { getGoogle, SCOPES } from '#lib/server/auth/google';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies, url }) => {
	const google = getGoogle(getEnv(), url.origin);
	const state = generateState();
	const verifier = generateCodeVerifier();
	const target = google.createAuthorizationURL(state, verifier, SCOPES);
	const opts = { path: '/', httpOnly: true, secure: !dev, sameSite: 'lax', maxAge: 600 } as const;
	cookies.set('cb_oauth_state', state, opts);
	cookies.set('cb_oauth_verifier', verifier, opts);
	redirect(302, target.toString(), { external: true });
};
