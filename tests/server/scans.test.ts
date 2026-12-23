import { afterAll, beforeEach, expect, test } from 'vitest';
import { getDecor, saveDecor } from '../../src/lib/server/decor';
import type { AppEnv } from '../../src/lib/server/env';
import { putScan, scanExists } from '../../src/lib/server/scans';
import { DEFAULT_DECOR } from '../../src/lib/shared/decor';
import { MAX_SCAN_BYTES, scanUrl, type Scan, type Scans } from '../../src/lib/shared/scans';
import { GET } from '../../src/routes/api/images/[...key]/+server';
import { PUT } from '../../src/routes/api/me/decor/+server';
import { POST } from '../../src/routes/api/me/scans/+server';
import { packGlb } from '../plush';
import { callRoute, makeFriends, makeUser, unmakeFriends } from './helpers';
import { disposeTestEnv, getTestEnv } from './setup';

afterAll(disposeTestEnv);

let env: Awaited<ReturnType<typeof getTestEnv>>;
let ana: App.SessionUser;
let ben: App.SessionUser;

beforeEach(async () => {
	env = await getTestEnv();
	ana = await makeUser(env, 'ana');
	ben = await makeUser(env, 'ben');
});

const ASSET = { asset: { version: '2.0' } };
const glb = (json: object = ASSET, bin = 16): Uint8Array<ArrayBuffer> => new Uint8Array(packGlb(json, Buffer.alloc(bin)));
/** The same file with one number in its header changed. */
const tampered = (at: number, value: number) => {
	const bytes = glb();
	new DataView(bytes.buffer).setUint32(at, value, true);
	return bytes;
};
const upload = (user: App.SessionUser | null, body: BodyInit | null, headers: Record<string, string> = {}) =>
	callRoute(POST as never, { env, user, method: 'POST', body, headers: { 'content-type': 'model/gltf-binary', ...headers } });
const view = (user: App.SessionUser | null, ownerId: string, id: string) =>
	callRoute(GET as never, { env, user, params: { key: scanUrl(ownerId, id).replace('/api/images/', '') } });
const save = (user: App.SessionUser, decor: object) => callRoute(PUT as never, { env, user, method: 'PUT', body: JSON.stringify({ ...DEFAULT_DECOR, ...decor }) });
const stored = async () => (await env.BUCKET.list()).objects.length;
const newScan = (user: App.SessionUser) => putScan(env, user.id, glb().buffer);
const scan = (id: string): Scan => ({ id, name: 'Bunny', height: 20, half: 8 });
const bindings = (): AppEnv => ({ DB: env.DB, BUCKET: env.BUCKET, GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '', OWNER_EMAIL: '' });

test('upload round trips for the owner', async () => {
	const res = await upload(ana, glb(), { 'content-type': 'text/html' }); // the type sent doesn't matter
	expect(res.status).toBe(200);
	const { id } = (await res.json()) as { id: string };
	const file = await view(ana, ana.id, id);
	expect(file.status).toBe(200);
	expect(new Uint8Array(await file.arrayBuffer())).toEqual(glb());
	expect(file.headers.get('content-type')).toBe('model/gltf-binary');
	expect(file.headers.get('x-content-type-options')).toBe('nosniff');
	expect(file.headers.get('cache-control')).toContain('immutable');
	expect(file.headers.get('x-cb-cacheable')).toBe('1');
});

test('friends can see a scan, uncached; strangers get 404', async () => {
	const id = await newScan(ana);
	expect((await view(ben, ana.id, id)).status).toBe(404);
	await makeFriends(env, ana, ben);
	const res = await view(ben, ana.id, id);
	expect(res.status).toBe(200);
	expect(res.headers.get('content-type')).toBe('model/gltf-binary');
	expect(res.headers.get('cache-control')).toBe('private, no-store');
	expect(res.headers.get('x-cb-cacheable')).toBeNull();
	await unmakeFriends(env, ana, ben);
	expect((await view(ben, ana.id, id)).status).toBe(404);
	expect((await view(null, ana.id, id)).status).toBe(401);
	expect((await view(ana, ana.id, crypto.randomUUID())).status).toBe(404);
});

test('bad uploads are 400 and store nothing', async () => {
	const image = (uri: string) => glb({ ...ASSET, images: [{ uri }] });
	const brokenJson = glb();
	brokenJson[20] = 0x58;
	const bad: Record<string, BodyInit | null> = {
		nothing: null,
		empty: new Uint8Array(),
		text: 'hello, this is no model at all',
		'other magic': tampered(0, 1),
		'version 1': tampered(4, 1),
		'too long a length': tampered(8, 9999),
		'a chunk past the end': tampered(12, 9999),
		'cut off': glb().slice(0, -4),
		'something after it': new Uint8Array([...glb(), 0, 0, 0, 0]),
		'broken JSON': brokenJson,
		'no asset': glb({}),
		'a picture elsewhere': image('https://example.com/a.png'),
		'a file beside it': image('skin.png'),
		'a data address': image('data:image/png;base64,AAAA'),
		'hidden in an extension': glb({ ...ASSET, extensions: { X: { more: [{ uri: '//example.com' }] } } }),
		'too big': glb(ASSET, MAX_SCAN_BYTES)
	};
	for (const [what, body] of Object.entries(bad)) expect((await upload(ana, body)).status, what).toBe(400);
	expect(await stored()).toBe(0);
});

test('an upload that says it is too big is refused without reading it', async () => {
	(globalThis as Record<string, unknown>).__TEST_ENV__ = env;
	let read = false;
	const request = { headers: new Headers({ 'content-length': String(MAX_SCAN_BYTES + 1) }), arrayBuffer: async () => ((read = true), glb().buffer) };
	await expect(POST({ request, locals: { user: ana } } as never)).rejects.toMatchObject({ status: 400 });
	expect(read).toBe(false);
});

test('signed out uploads are 401 and store nothing', async () => {
	expect((await upload(null, glb())).status).toBe(401);
	expect(await stored()).toBe(0);
});

test('saving decor deletes only the scans it no longer names', async () => {
	const [a, b] = [await newScan(ana), await newScan(ana)];
	expect((await save(ana, { scans: { 'scan-1': scan(a), 'scan-2': scan(b) } })).status).toBe(200);
	// Renamed and in another slot, it is still the same file.
	expect((await save(ana, { scans: { 'scan-5': { ...scan(b), name: 'Rabbit' } } })).status).toBe(200);
	expect(await scanExists(env, ana.id, a)).toBe(false);
	expect(await scanExists(env, ana.id, b)).toBe(true);
	expect((await getDecor(env, ana.id)).scans).toEqual({ 'scan-5': { ...scan(b), name: 'Rabbit' } });
	await save(ana, { scans: {} });
	expect(await stored()).toBe(0);
});

test("scans that aren't yours or don't exist are refused", async () => {
	const [mine, theirs] = [await newScan(ana), await newScan(ben)];
	await save(ana, { scans: { 'scan-1': scan(mine) } });
	for (const id of [crypto.randomUUID(), theirs]) expect((await save(ana, { scans: { 'scan-1': scan(id) } })).status).toBe(400);
	expect((await getDecor(env, ana.id)).scans).toEqual({ 'scan-1': scan(mine) });
	expect(await scanExists(env, ana.id, mine)).toBe(true);
	expect(await scanExists(env, ben.id, theirs)).toBe(true);
});

test('a save that says nothing about scans keeps them where they are', async () => {
	const id = await newScan(ana);
	const spot = { on: 'floor', a: 90, b: 120, turn: 30 };
	const scans: Scans = { 'scan-1': scan(id) };
	await save(ana, { scans, layout: { 'scan-1': spot } });
	const { scans: _, ...older } = DEFAULT_DECOR; // what a copy of the app from before scans sends
	for (const layout of [{}, { can: null }]) {
		const res = await callRoute(PUT as never, { env, user: ana, method: 'PUT', body: JSON.stringify({ ...older, wall: 'sage', layout }) });
		expect(await res.json()).toMatchObject({ decor: { wall: 'sage', scans, layout: { ...layout, 'scan-1': spot } } });
	}
	expect(await scanExists(env, ana.id, id)).toBe(true);
});

test('a failed delete does not fail the save', async () => {
	const id = await newScan(ana);
	await save(ana, { scans: { 'scan-1': scan(id) } });
	const BUCKET = { delete: () => Promise.reject(new Error('R2 is down')) } as unknown as R2Bucket;
	await saveDecor({ ...bindings(), BUCKET }, ana.id, { scans: {} });
	expect((await getDecor(env, ana.id)).scans).toEqual({});
});
