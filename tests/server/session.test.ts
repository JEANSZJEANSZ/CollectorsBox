import { afterAll, beforeEach, expect, test } from 'vitest';
import { eq } from 'drizzle-orm';
import { getDb } from '../../src/lib/server/db/client';
import { sessions, users } from '../../src/lib/server/db/schema';
import {
	createSession,
	generateSessionToken,
	invalidateSession,
	validateSessionToken
} from '../../src/lib/server/auth/session';
import { disposeTestEnv, getTestEnv } from './setup';

afterAll(disposeTestEnv);

const DAY = 86_400_000;
let db: ReturnType<typeof getDb>;

beforeEach(async () => {
	const env = await getTestEnv();
	db = getDb(env);
	await db.insert(users).values({
		id: 'u1',
		googleSub: 's1',
		email: 'a@x.test',
		displayName: 'Alex',
		createdAt: 1
	});
});

test('a created session validates and returns the user', async () => {
	const token = generateSessionToken();
	await createSession(db, token, 'u1');
	const res = await validateSessionToken(db, token);
	expect(res.user).toEqual({ id: 'u1', displayName: 'Alex', avatarUrl: null, timezone: 'UTC' });
	expect(res.session).not.toBeNull();
});

test('tokens are lowercase base32 and unique', () => {
	const a = generateSessionToken();
	expect(a).toMatch(/^[a-z2-7]{32}$/);
	expect(generateSessionToken()).not.toBe(a);
});

test('an expired session returns nulls and is deleted', async () => {
	const token = generateSessionToken();
	const s = await createSession(db, token, 'u1');
	await db.update(sessions).set({ expiresAt: Date.now() - 1 }).where(eq(sessions.id, s.id));
	expect(await validateSessionToken(db, token)).toEqual({ session: null, user: null });
	expect(await db.select().from(sessions)).toHaveLength(0);
});

test('a session with under 15 days left is extended to 30 days', async () => {
	const token = generateSessionToken();
	const s = await createSession(db, token, 'u1');
	await db
		.update(sessions)
		.set({ expiresAt: Date.now() + 10 * DAY })
		.where(eq(sessions.id, s.id));
	const res = await validateSessionToken(db, token);
	expect(res.session!.expiresAt).toBeGreaterThan(Date.now() + 29 * DAY);
});

test('an invalidated session returns nulls', async () => {
	const token = generateSessionToken();
	const s = await createSession(db, token, 'u1');
	await invalidateSession(db, s.id);
	expect(await validateSessionToken(db, token)).toEqual({ session: null, user: null });
});

test('an unknown token returns nulls', async () => {
	expect(await validateSessionToken(db, 'nope')).toEqual({ session: null, user: null });
});
