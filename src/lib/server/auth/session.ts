import type { Cookies } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { dev } from '$app/env';
import type { Db } from '../db/client';
import { sessions, users } from '../db/schema';

export const SESSION_COOKIE = 'cb_session';
const DAY = 86_400_000;
const LIFETIME = 30 * DAY;
const REFRESH_BELOW = 15 * DAY;

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';

/** 20 random bytes as lowercase base32 (32 chars). */
export function generateSessionToken(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(20));
	let bits = 0;
	let value = 0;
	let out = '';
	for (const b of bytes) {
		value = (value << 8) | b;
		bits += 8;
		while (bits >= 5) {
			out += ALPHABET[(value >>> (bits - 5)) & 31];
			bits -= 5;
		}
	}
	return out;
}

async function sessionIdFor(token: string): Promise<string> {
	const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
	return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function createSession(db: Db, token: string, userId: string) {
	const id = await sessionIdFor(token);
	const expiresAt = Date.now() + LIFETIME;
	await db.insert(sessions).values({ id, userId, expiresAt });
	return { id, expiresAt };
}

type Valid = { session: { id: string; expiresAt: number }; user: App.SessionUser };
type Invalid = { session: null; user: null };

export async function validateSessionToken(db: Db, token: string): Promise<Valid | Invalid> {
	const id = await sessionIdFor(token);
	const row = (
		await db
			.select({
				expiresAt: sessions.expiresAt,
				id: users.id,
				displayName: users.displayName,
				avatarUrl: users.avatarUrl,
				timezone: users.timezone
			})
			.from(sessions)
			.innerJoin(users, eq(sessions.userId, users.id))
			.where(eq(sessions.id, id))
	)[0];
	if (!row) return { session: null, user: null };
	const now = Date.now();
	if (row.expiresAt <= now) {
		await db.delete(sessions).where(eq(sessions.id, id));
		return { session: null, user: null };
	}
	let expiresAt = row.expiresAt;
	if (expiresAt - now < REFRESH_BELOW) {
		expiresAt = now + LIFETIME;
		await db.update(sessions).set({ expiresAt }).where(eq(sessions.id, id));
	}
	return {
		session: { id, expiresAt },
		user: {
			id: row.id,
			displayName: row.displayName,
			avatarUrl: row.avatarUrl,
			timezone: row.timezone
		}
	};
}

export async function invalidateSession(db: Db, sessionId: string): Promise<void> {
	await db.delete(sessions).where(eq(sessions.id, sessionId));
}

export function setSessionCookie(cookies: Cookies, token: string, expiresAt: number): void {
	cookies.set(SESSION_COOKIE, token, {
		path: '/',
		httpOnly: true,
		secure: !dev,
		sameSite: 'lax',
		expires: new Date(expiresAt)
	});
}

export function deleteSessionCookie(cookies: Cookies): void {
	cookies.delete(SESSION_COOKIE, { path: '/' });
}
