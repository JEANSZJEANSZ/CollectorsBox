import { afterAll, beforeEach, expect, test } from 'vitest';
import { DEFAULT_DECOR, paintUrl, type Decor } from '../../src/lib/shared/decor';
import { getDecor, saveDecor } from '../../src/lib/server/decor';
import type { AppEnv } from '../../src/lib/server/env';
import { deletePaint, paintExists, putPaint } from '../../src/lib/server/paint';
import { GET } from '../../src/routes/api/images/[...key]/+server';
import { PUT } from '../../src/routes/api/me/decor/+server';
import { POST } from '../../src/routes/api/me/paint/+server';
import { callRoute, makeFriends, makeUser, unmakeFriends } from './helpers';
import { disposeTestEnv, getTestEnv } from './setup';

afterAll(disposeTestEnv);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX = 2 * 1024 * 1024;

let env: Awaited<ReturnType<typeof getTestEnv>>;
let ana: App.SessionUser;
let ben: App.SessionUser;

beforeEach(async () => {
	env = await getTestEnv();
	ana = await makeUser(env, 'ana');
	ben = await makeUser(env, 'ben');
});

/** Bytes that start like a WebP, `size` long. */
function webp(size = 16): Uint8Array<ArrayBuffer> {
	const bytes = new Uint8Array(size).fill(7);
	bytes.set(new TextEncoder().encode('RIFF'), 0);
	bytes.set(new TextEncoder().encode('WEBP'), 8);
	return bytes;
}

const upload = (user: App.SessionUser | null, body: BodyInit | null, headers: Record<string, string> = {}) =>
	callRoute(POST as never, { env, user, method: 'POST', body, headers: { 'content-type': 'image/webp', ...headers } });
const view = (user: App.SessionUser | null, ownerId: string, id: string) =>
	callRoute(GET as never, { env, user, params: { key: paintUrl(ownerId, id).replace('/api/images/', '') } });
const put = (user: App.SessionUser, paint: Decor['paint']) =>
	callRoute(PUT as never, { env, user, method: 'PUT', body: JSON.stringify({ ...DEFAULT_DECOR, paint }) });
const stored = async () => (await env.BUCKET.list()).objects.length;
const newPaint = (user: App.SessionUser) => putPaint(env, user.id, webp().buffer);

test('upload round trips for the owner', async () => {
	const res = await upload(ana, webp());
	expect(res.status).toBe(200);
	const { id } = (await res.json()) as { id: string };
	expect(id).toMatch(UUID);
	const image = await view(ana, ana.id, id);
	expect(image.status).toBe(200);
	expect(new Uint8Array(await image.arrayBuffer())).toEqual(webp());
	expect(image.headers.get('content-type')).toBe('image/webp');
	expect(image.headers.get('cache-control')).toContain('immutable');
	expect(image.headers.get('x-cb-cacheable')).toBe('1');
});

test('friends can see paint, uncached; strangers get 404', async () => {
	const id = await newPaint(ana);
	expect((await view(ben, ana.id, id)).status).toBe(404);
	await makeFriends(env, ana, ben);
	const res = await view(ben, ana.id, id);
	expect(res.status).toBe(200);
	expect(res.headers.get('cache-control')).toBe('private, no-store');
	expect(res.headers.get('x-cb-cacheable')).toBeNull();
	await unmakeFriends(env, ana, ben);
	expect((await view(ben, ana.id, id)).status).toBe(404);
	expect((await view(null, ana.id, id)).status).toBe(401);
});

test('paint that was never stored is 404, even for its owner', async () => {
	expect((await view(ana, ana.id, crypto.randomUUID())).status).toBe(404);
});

test('bad uploads are 400 and store nothing', async () => {
	const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0]);
	expect((await upload(ana, null)).status).toBe(400);
	expect((await upload(ana, new Uint8Array())).status).toBe(400);
	expect((await upload(ana, png)).status).toBe(400);
	expect((await upload(ana, webp(MAX + 1))).status).toBe(400);
	expect(await stored()).toBe(0);
});

test('an upload that says it is too big is refused without reading it', async () => {
	(globalThis as Record<string, unknown>).__TEST_ENV__ = env;
	let read = false;
	const request = {
		headers: new Headers({ 'content-length': String(MAX + 1) }),
		arrayBuffer: async () => ((read = true), webp().buffer)
	};
	await expect(POST({ request, locals: { user: ana } } as never)).rejects.toMatchObject({ status: 400 });
	expect(read).toBe(false);
	expect(await stored()).toBe(0);
});

test('an upload of exactly 2 MB is stored', async () => {
	expect((await upload(ana, webp(MAX))).status).toBe(200);
	expect(await stored()).toBe(1);
});

test('signed out uploads are 401 and store nothing', async () => {
	expect((await upload(null, webp())).status).toBe(401);
	expect(await stored()).toBe(0);
});

test('deleting paint touches only the ids given, for that person', async () => {
	const [a, b] = [await newPaint(ana), await newPaint(ana)];
	await deletePaint(env, ben.id, [a]);
	await deletePaint(env, ana.id, []);
	expect(await stored()).toBe(2);
	await deletePaint(env, ana.id, [a]);
	expect(await paintExists(env, ana.id, a)).toBe(false);
	expect(await paintExists(env, ana.id, b)).toBe(true);
});

test('saving decor deletes only the paint it replaced', async () => {
	const [a, b, side] = [await newPaint(ana), await newPaint(ana), await newPaint(ana)];
	expect((await put(ana, { back: a, side })).status).toBe(200);
	expect(await stored()).toBe(3);

	expect((await put(ana, { back: b, side })).status).toBe(200);
	expect(await paintExists(env, ana.id, a)).toBe(false);
	expect(await paintExists(env, ana.id, b)).toBe(true);
	expect(await paintExists(env, ana.id, side)).toBe(true);

	expect((await put(ana, { back: b, side: null })).status).toBe(200);
	expect(await paintExists(env, ana.id, b)).toBe(true);
	expect(await paintExists(env, ana.id, side)).toBe(false);
	expect((await getDecor(env, ana.id)).paint).toEqual({ back: b, side: null });
});

test('paint moved to the other wall is kept', async () => {
	const a = await newPaint(ana);
	await put(ana, { back: a, side: null });
	expect((await put(ana, { back: null, side: a })).status).toBe(200);
	expect(await paintExists(env, ana.id, a)).toBe(true);
});

test('paint that isn\'t yours or doesn\'t exist is refused', async () => {
	const mine = await newPaint(ana);
	const theirs = await newPaint(ben);
	await put(ana, { back: mine, side: null });
	for (const id of [crypto.randomUUID(), theirs]) {
		expect((await put(ana, { back: id, side: null })).status).toBe(400);
		expect((await put(ana, { back: mine, side: id })).status).toBe(400);
	}
	expect((await getDecor(env, ana.id)).paint).toEqual({ back: mine, side: null });
	expect(await paintExists(env, ana.id, mine)).toBe(true);
	expect(await paintExists(env, ben.id, theirs)).toBe(true);
});

test('a save that says nothing about paint keeps it', async () => {
	const a = await newPaint(ana);
	await put(ana, { back: a, side: null });
	const { paint: _, ...older } = DEFAULT_DECOR; // what a copy of the app from before painting sends
	const res = await callRoute(PUT as never, { env, user: ana, method: 'PUT', body: JSON.stringify({ ...older, wall: 'sage' }) });
	expect(await res.json()).toMatchObject({ decor: { wall: 'sage', paint: { back: a, side: null } } });
	expect(await paintExists(env, ana.id, a)).toBe(true);
});

test('unchanged paint is not looked up again', async () => {
	const a = await newPaint(ana);
	await put(ana, { back: a, side: null });
	const BUCKET = { head: () => Promise.reject(new Error('looked up')) } as unknown as R2Bucket;
	const saved = await saveDecor({ ...bindings(), BUCKET }, ana.id, { wall: 'sage', paint: { back: a, side: null } });
	expect(saved).toMatchObject({ wall: 'sage', paint: { back: a, side: null } });
});

test('a failed delete does not fail the save', async () => {
	const a = await newPaint(ana);
	await put(ana, { back: a, side: null });
	const BUCKET = { delete: () => Promise.reject(new Error('R2 is down')) } as unknown as R2Bucket;
	await saveDecor({ ...bindings(), BUCKET }, ana.id, { paint: { back: null, side: null } });
	expect((await getDecor(env, ana.id)).paint).toEqual({ back: null, side: null });
});

/** The test bindings as a plain object, so one can be swapped for a broken one. */
function bindings(): AppEnv {
	return { DB: env.DB, BUCKET: env.BUCKET, GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '', OWNER_EMAIL: '' };
}
