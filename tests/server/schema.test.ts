import { afterAll, beforeEach, expect, test } from 'vitest';
import { eq } from 'drizzle-orm';
import { getDb } from '../../src/lib/server/db/client';
import { items, users } from '../../src/lib/server/db/schema';
import { disposeTestEnv, getTestEnv } from './setup';

afterAll(disposeTestEnv);

let env: import('../../src/lib/server/env').AppEnv;
let db: ReturnType<typeof getDb>;

beforeEach(async () => {
	env = await getTestEnv();
	db = getDb(env);
});

const user = (id: string, sub = `sub-${id}`) => ({
	id,
	googleSub: sub,
	email: `${id}@x.test`,
	displayName: id,
	createdAt: 1
});

const item = (id: string, userId: string) => ({
	id,
	userId,
	itemDate: '2026-12-06',
	monthKey: '2026-12',
	kind: 'card',
	tag: 'other',
	frontKey: 'f',
	thumbKey: 't',
	widthMm: 56,
	heightMm: 140,
	capturedAt: 1,
	capturedDay: '2026-12-06',
	createdAt: 1
});

test('inserting a user then an item for that user succeeds', async () => {
	await db.insert(users).values(user('u1'));
	await db.insert(items).values(item('i1', 'u1'));
	const rows = await db.select().from(items).where(eq(items.userId, 'u1'));
	expect(rows).toHaveLength(1);
	expect(rows[0].location).toBe('box');
	expect(rows[0].isPrivate).toBe(false);
});

test('an item with a missing user is rejected', async () => {
	await expect(db.insert(items).values(item('i1', 'nobody'))).rejects.toThrow();
});

test('deleting a user cascades to their items', async () => {
	await db.insert(users).values(user('u1'));
	await db.insert(items).values(item('i1', 'u1'));
	await db.delete(users).where(eq(users.id, 'u1'));
	expect(await db.select().from(items)).toHaveLength(0);
});

test('a duplicate googleSub is rejected', async () => {
	await db.insert(users).values(user('u1', 'same'));
	await expect(db.insert(users).values(user('u2', 'same'))).rejects.toThrow();
});
