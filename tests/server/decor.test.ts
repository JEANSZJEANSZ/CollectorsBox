import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, expect, test } from 'vitest';
import { DEFAULT_DECOR, type Decor } from '../../src/lib/shared/decor';
import { getDb } from '../../src/lib/server/db/client';
import { decors, users } from '../../src/lib/server/db/schema';
import { getDecor, saveDecor } from '../../src/lib/server/decor';
import { putPaint } from '../../src/lib/server/paint';
import { GET, PUT } from '../../src/routes/api/me/decor/+server';
import { load as ownLoad } from '../../src/routes/+page.server';
import { load as visitLoad } from '../../src/routes/u/[userId]/+page.server';
import { callRoute, makeFriends, makeUser, unmakeFriends } from './helpers';
import { disposeTestEnv, getTestEnv } from './setup';

afterAll(disposeTestEnv);

let env: Awaited<ReturnType<typeof getTestEnv>>;
let ana: App.SessionUser;
let ben: App.SessionUser;
const cosy: Decor = { wall: 'sage', wood: 'walnut', boxes: 'harvest', lamp: 'rose', plant: 'cactus', backdrop: 'lilac', weather: 'snow', coat: 'grey', props: ['rug', 'cat'], paint: { back: null, side: null }, layout: { chair: { on: 'floor', a: 60, b: 90, turn: 45 }, fern: null }, scans: {} };

beforeEach(async () => {
	env = await getTestEnv();
	ana = await makeUser(env, 'ana');
	ben = await makeUser(env, 'ben');
});

const get = (user: App.SessionUser | null) => callRoute(GET as never, { env, user });
const put = (user: App.SessionUser | null, body: string) =>
	callRoute(PUT as never, { env, user, method: 'PUT', body, headers: { 'content-type': 'application/json' } });
const visit = async (viewer: App.SessionUser, ownerId: string) =>
	(await visitLoad({ locals: { user: viewer }, params: { userId: ownerId }, setHeaders() {} } as never)) as Record<string, unknown>;

test('a new desk has the default decor', async () => {
	const res = await get(ana);
	expect(res.status).toBe(200);
	expect(await res.json()).toEqual({ decor: DEFAULT_DECOR });
});

test('saving round trips, and saving again replaces', async () => {
	const res = await put(ana, JSON.stringify(cosy));
	expect(res.status).toBe(200);
	expect(await res.json()).toEqual({ decor: cosy });
	expect(await (await get(ana)).json()).toEqual({ decor: cosy });
	await put(ana, JSON.stringify({ ...cosy, wall: 'dusk', props: [] }));
	expect(await getDecor(env, ana.id)).toEqual({ ...cosy, wall: 'dusk', props: [] });
	expect(await getDb(env).select().from(decors)).toHaveLength(1);
});

test('one person\'s decor never touches another\'s', async () => {
	await put(ana, JSON.stringify({ ...cosy, userId: ben.id }));
	expect(await (await get(ben)).json()).toEqual({ decor: DEFAULT_DECOR });
});

test('signed out is 401', async () => {
	expect((await get(null)).status).toBe(401);
	expect((await put(null, JSON.stringify(cosy))).status).toBe(401);
	expect(await getDb(env).select().from(decors)).toHaveLength(0);
});

test.each(['', '{oops', 'null', '[]', '"sage"', '4'])('body %j is 400 and stores nothing', async (body) => {
	expect((await put(ana, body)).status).toBe(400);
	expect(await getDb(env).select().from(decors)).toHaveLength(0);
});

test('unknown ids are stored as defaults', async () => {
	const res = await put(ana, JSON.stringify({ ...cosy, wall: 'neon', props: ['cat', 'dragon', 'cat'] }));
	expect(await res.json()).toEqual({ decor: { ...cosy, wall: 'cream', props: ['cat'] } });
});

test('stored data that no longer fits the catalogue still loads', async () => {
	await getDb(env).insert(decors).values({ userId: ana.id, data: '{"wall":"retired","lamp":"rose"}', updatedAt: 1 });
	expect(await getDecor(env, ana.id)).toEqual({ ...DEFAULT_DECOR, lamp: 'rose' });
	await getDb(env).update(decors).set({ data: 'not json' });
	expect(await getDecor(env, ana.id)).toEqual(DEFAULT_DECOR);
});

test('the desk page loads its owner\'s decor', async () => {
	await saveDecor(env, ana.id, cosy);
	const data = (await ownLoad({ locals: { user: ana } } as never)) as { decor: Decor; userId: string };
	expect(data.decor).toEqual(cosy);
	expect(data.userId).toBe(ana.id); // the page needs it to find its own wall paint
});

test('saved paint reaches the desk page and a visiting friend', async () => {
	const back = await putPaint(env, ana.id, new Uint8Array([1, 2, 3]).buffer);
	await saveDecor(env, ana.id, { ...cosy, paint: { back, side: null } });
	await makeFriends(env, ana, ben);
	const painted = { ...cosy, paint: { back, side: null } };
	expect(await ownLoad({ locals: { user: ana } } as never)).toMatchObject({ decor: painted });
	expect(await visit(ben, ana.id)).toMatchObject({ unavailable: false, decor: painted });
});

test('friends see the decor, strangers learn nothing', async () => {
	await saveDecor(env, ana.id, cosy);
	expect(await visit(ben, ana.id)).toEqual({ unavailable: true });
	expect(await visit(ben, 'no-such-user')).toEqual({ unavailable: true });
	await makeFriends(env, ana, ben);
	expect(await visit(ben, ana.id)).toMatchObject({ unavailable: false, decor: cosy });
	expect(await visit(ana, ben.id)).toMatchObject({ unavailable: false, decor: DEFAULT_DECOR });
	await unmakeFriends(env, ana, ben);
	expect(await visit(ben, ana.id)).toEqual({ unavailable: true });
});

test('deleting a user deletes their decor', async () => {
	await saveDecor(env, ana.id, cosy);
	await getDb(env).delete(users).where(eq(users.id, ana.id));
	expect(await getDb(env).select().from(decors)).toHaveLength(0);
});

test('a save that says nothing about the layout keeps it, and an empty one clears it', async () => {
	await saveDecor(env, ana.id, cosy);
	const { layout: _, ...older } = cosy;
	expect((await saveDecor(env, ana.id, older)).layout).toEqual(cosy.layout);
	expect((await saveDecor(env, ana.id, { ...cosy, layout: {} })).layout).toEqual({});
});
