import { afterAll, beforeEach, expect, test } from 'vitest';
import { GET } from '../../src/routes/api/images/[...key]/+server';
import { getDb } from '../../src/lib/server/db/client';
import { items } from '../../src/lib/server/db/schema';
import { eq } from 'drizzle-orm';
import { callRoute, makeFriends, makeItem, makeUser, unmakeFriends } from './helpers';
import { disposeTestEnv, getTestEnv } from './setup';

afterAll(disposeTestEnv);

let env: Awaited<ReturnType<typeof getTestEnv>>;
let owner: App.SessionUser;
let friend: App.SessionUser;
let stranger: App.SessionUser;

beforeEach(async () => {
	env = await getTestEnv();
	owner = await makeUser(env, 'owner');
	friend = await makeUser(env, 'friend');
	stranger = await makeUser(env, 'stranger');
	await makeFriends(env, owner, friend);
});

const get = (user: App.SessionUser | null, key: string) =>
	callRoute(GET as never, { env, user, params: { key } });

test('owner gets the image with long-lived cache headers', async () => {
	const it = await makeItem(env, owner.id);
	const res = await get(owner, it.frontKey);
	expect(res.status).toBe(200);
	expect(res.headers.get('content-type')).toBe('image/webp');
	expect(res.headers.get('x-cb-cacheable')).toBe('1');
	expect(res.headers.get('cache-control')).toContain('immutable');
	expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
});

test('a friend gets the image with no-store and no cacheable marker', async () => {
	const it = await makeItem(env, owner.id);
	const res = await get(friend, it.thumbKey);
	expect(res.status).toBe(200);
	expect(res.headers.get('cache-control')).toContain('no-store');
	expect(res.headers.get('x-cb-cacheable')).toBeNull();
});

test('a stranger gets 404', async () => {
	const it = await makeItem(env, owner.id);
	expect((await get(stranger, it.frontKey)).status).toBe(404);
});

test('logged out gets 401', async () => {
	const it = await makeItem(env, owner.id);
	expect((await get(null, it.frontKey)).status).toBe(401);
});

test('a friend gets 404 for a private item', async () => {
	const it = await makeItem(env, owner.id, { isPrivate: true });
	expect((await get(friend, it.frontKey)).status).toBe(404);
	expect((await get(owner, it.frontKey)).status).toBe(200);
});

test('a friend gets 404 for a trashed item, the owner still gets 200', async () => {
	const it = await makeItem(env, owner.id);
	await getDb(env).update(items).set({ deletedAt: Date.now() }).where(eq(items.id, it.id));
	expect((await get(friend, it.frontKey)).status).toBe(404);
	expect((await get(owner, it.frontKey)).status).toBe(200);
});

test('access ends immediately when the friendship is removed', async () => {
	const it = await makeItem(env, owner.id);
	expect((await get(friend, it.frontKey)).status).toBe(200);
	await unmakeFriends(env, owner, friend);
	expect((await get(friend, it.frontKey)).status).toBe(404);
});

test('a key whose user segment does not match the item owner gets 404', async () => {
	const it = await makeItem(env, owner.id);
	expect((await get(stranger, `u/${stranger.id}/${it.id}/front.webp`)).status).toBe(404);
});

test('an unknown file name gets 404', async () => {
	const it = await makeItem(env, owner.id);
	expect((await get(owner, `u/${owner.id}/${it.id}/secret.txt`)).status).toBe(404);
});
