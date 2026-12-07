import { afterAll, beforeEach, expect, test } from 'vitest';
import { eq } from 'drizzle-orm';
import { getDb } from '../../src/lib/server/db/client';
import { invites, items } from '../../src/lib/server/db/schema';
import { areFriends } from '../../src/lib/server/access';
import { acceptInvite, createInvite, listFriends, unfriend } from '../../src/lib/server/friends';
import { GET as friendItems } from '../../src/routes/api/users/[userId]/items/+server';
import { DELETE as removeFriend } from '../../src/routes/api/friends/[userId]/+server';
import { GET as image } from '../../src/routes/api/images/[...key]/+server';
import { callRoute, makeItem, makeUser } from './helpers';
import { disposeTestEnv, getTestEnv } from './setup';

afterAll(disposeTestEnv);

let env: Awaited<ReturnType<typeof getTestEnv>>;
let ana: App.SessionUser;
let ben: App.SessionUser;
const db = () => getDb(env);

beforeEach(async () => {
	env = await getTestEnv();
	ana = await makeUser(env, 'ana');
	ben = await makeUser(env, 'ben');
});

const befriend = async () => {
	const inv = await createInvite(db(), ana.id, 'http://x.test');
	return acceptInvite(db(), ben.id, inv.code);
};
const theirItems = (viewer: App.SessionUser, ownerId: string) =>
	callRoute(friendItems as never, { env, user: viewer, params: { userId: ownerId } });

test('invite create + accept makes both users friends', async () => {
	const inv = await createInvite(db(), ana.id, 'http://x.test');
	expect(inv.code).toMatch(/^[A-Z0-9]{10}$/);
	expect(inv.url).toBe(`http://x.test/invite/${inv.code}`);
	const r = await acceptInvite(db(), ben.id, inv.code);
	expect(r).toEqual({ ok: true, friendId: ana.id });
	expect(await areFriends(db(), ana.id, ben.id)).toBe(true);
	expect(await areFriends(db(), ben.id, ana.id)).toBe(true);
});

test('own invite is rejected as self', async () => {
	const inv = await createInvite(db(), ana.id, 'http://x.test');
	expect(await acceptInvite(db(), ana.id, inv.code)).toEqual({ ok: false, reason: 'self' });
});

test('used and expired invites are invalid', async () => {
	const inv = await createInvite(db(), ana.id, 'http://x.test');
	await acceptInvite(db(), ben.id, inv.code);
	const cleo = await makeUser(env, 'cleo');
	expect(await acceptInvite(db(), cleo.id, inv.code)).toEqual({ ok: false, reason: 'invite_invalid' });
	const old = await createInvite(db(), ana.id, 'http://x.test');
	await db().update(invites).set({ expiresAt: Date.now() - 1 }).where(eq(invites.code, old.code));
	expect(await acceptInvite(db(), cleo.id, old.code)).toEqual({ ok: false, reason: 'invite_invalid' });
	expect(await acceptInvite(db(), cleo.id, 'NOPE')).toEqual({ ok: false, reason: 'invite_invalid' });
});

test('accepting when already friends does not duplicate', async () => {
	await befriend();
	const again = await createInvite(db(), ana.id, 'http://x.test');
	expect((await acceptInvite(db(), ben.id, again.code)).ok).toBe(true);
	expect(await listFriends(env, ben.id)).toHaveLength(1);
});

test('listFriends is sorted by name with current streak', async () => {
	await befriend();
	const zed = await makeUser(env, 'zed');
	const inv = await createInvite(db(), zed.id, 'http://x.test');
	await acceptInvite(db(), ana.id, inv.code);
	const list = await listFriends(env, ana.id);
	expect(list.map((f) => f.displayName)).toEqual(['ben', 'zed']);
	expect(typeof list[0].streak).toBe('number');
});

test('friend items route: only public, non-trashed, with layout; strangers get 404', async () => {
	await befriend();
	const pub = await makeItem(env, ana.id, { location: 'desk', posX: 1, posY: 2, posZ: 3, rot: '[0,0,0,1]' });
	await makeItem(env, ana.id, { isPrivate: true });
	await makeItem(env, ana.id, { deletedAt: Date.now() });
	const res = await theirItems(ben, ana.id);
	expect(res.status).toBe(200);
	const body = (await res.json()) as { user: { id: string }; items: { id: string; pos: number[] | null }[] };
	expect(body.user.id).toBe(ana.id);
	expect(body.items.map((i) => i.id)).toEqual([pub.id]);
	expect(body.items[0].pos).toEqual([1, 2, 3]);

	const stranger = await makeUser(env, 'stranger');
	expect((await theirItems(stranger, ana.id)).status).toBe(404);
});

test('unfriending ends access to items and images immediately', async () => {
	await befriend();
	const it = await makeItem(env, ana.id);
	const key = `u/${ana.id}/${it.id}/front.webp`;
	const img = () => callRoute(image as never, { env, user: ben, params: { key } });
	expect((await img()).status).toBe(200);
	expect((await theirItems(ben, ana.id)).status).toBe(200);

	const del = await callRoute(removeFriend as never, { env, user: ana, method: 'DELETE', params: { userId: ben.id } });
	expect(del.status).toBe(204);
	expect((await theirItems(ben, ana.id)).status).toBe(404);
	expect((await img()).status).toBe(404);
});

test('making an item private hides it from the next list', async () => {
	await befriend();
	const it = await makeItem(env, ana.id);
	expect(((await (await theirItems(ben, ana.id)).json()) as { items: unknown[] }).items).toHaveLength(1);
	await db().update(items).set({ isPrivate: true }).where(eq(items.id, it.id));
	expect(((await (await theirItems(ben, ana.id)).json()) as { items: unknown[] }).items).toHaveLength(0);
});

test('unfriend helper is symmetric', async () => {
	await befriend();
	await unfriend(db(), ben.id, ana.id);
	expect(await areFriends(db(), ana.id, ben.id)).toBe(false);
});
