import { afterAll, beforeEach, expect, test } from 'vitest';
import { eq } from 'drizzle-orm';
import { getDb } from '../../src/lib/server/db/client';
import { friendships, invites, users } from '../../src/lib/server/db/schema';
import { resolveLogin } from '../../src/lib/server/auth/signup';
import { disposeTestEnv, getTestEnv } from './setup';

afterAll(disposeTestEnv);

const OWNER = 'owner@x.test';
let db: ReturnType<typeof getDb>;

const profile = (sub: string, email = `${sub}@x.test`) => ({
	sub,
	email,
	name: sub,
	picture: null
});

beforeEach(async () => {
	db = getDb(await getTestEnv());
});

test('an existing sub logs in without creating a user', async () => {
	await db.insert(users).values({
		id: 'u1',
		googleSub: 'g1',
		email: 'g1@x.test',
		displayName: 'g1',
		createdAt: 1
	});
	const r = await resolveLogin(db, profile('g1'), null, OWNER);
	expect(r).toEqual({ ok: true, userId: 'u1', created: false });
});

test('the owner email bootstraps the first account without an invite', async () => {
	const r = await resolveLogin(db, profile('o', OWNER), null, OWNER);
	expect(r.ok).toBe(true);
	expect(r.ok && r.created).toBe(true);
});

test('an empty database with a different email needs an invite', async () => {
	const r = await resolveLogin(db, profile('x', 'x@x.test'), null, OWNER);
	expect(r).toEqual({ ok: false, reason: 'invite_required' });
});

test('the owner email does not bypass invites once users exist', async () => {
	await resolveLogin(db, profile('first', 'first@x.test'), null, 'first@x.test');
	const r = await resolveLogin(db, profile('o', OWNER), null, OWNER);
	expect(r).toEqual({ ok: false, reason: 'invite_required' });
});

async function seedInviter() {
	await db.insert(users).values({
		id: 'inviter',
		googleSub: 'gi',
		email: 'i@x.test',
		displayName: 'Inviter',
		createdAt: 1
	});
}

test('a valid invite creates the user, marks it used and makes a friendship', async () => {
	await seedInviter();
	await db.insert(invites).values({ code: 'abc', createdBy: 'inviter', expiresAt: Date.now() + 1e6 });
	const r = await resolveLogin(db, profile('new'), 'abc', OWNER);
	expect(r.ok && r.created).toBe(true);
	const invite = (await db.select().from(invites).where(eq(invites.code, 'abc')))[0];
	expect(invite.usedBy).toBe(r.ok ? r.userId : null);
	const f = await db.select().from(friendships);
	expect(f).toHaveLength(1);
	expect(f[0].userA < f[0].userB).toBe(true);
	expect([f[0].userA, f[0].userB].sort()).toEqual(['inviter', r.ok ? r.userId : ''].sort());
});

test('a used invite is invalid', async () => {
	await seedInviter();
	await db
		.insert(invites)
		.values({ code: 'abc', createdBy: 'inviter', usedBy: 'someone', expiresAt: Date.now() + 1e6 });
	expect(await resolveLogin(db, profile('new'), 'abc', OWNER)).toEqual({
		ok: false,
		reason: 'invite_invalid'
	});
});

test('an expired invite is invalid', async () => {
	await seedInviter();
	await db.insert(invites).values({ code: 'abc', createdBy: 'inviter', expiresAt: Date.now() - 1 });
	expect(await resolveLogin(db, profile('new'), 'abc', OWNER)).toEqual({
		ok: false,
		reason: 'invite_invalid'
	});
});

test('an unknown invite code is invalid', async () => {
	expect(await resolveLogin(db, profile('new'), 'zzz', OWNER)).toEqual({
		ok: false,
		reason: 'invite_invalid'
	});
});
