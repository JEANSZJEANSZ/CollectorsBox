import { afterAll, beforeEach, expect, test } from 'vitest';
import { eq } from 'drizzle-orm';
import { GET as listItems, POST as createItemRoute } from '../../src/routes/api/items/+server';
import { DELETE, PATCH } from '../../src/routes/api/items/[id]/+server';
import { POST as restoreRoute } from '../../src/routes/api/items/[id]/restore/+server';
import { GET as trashRoute } from '../../src/routes/api/trash/+server';
import { GET as meRoute } from '../../src/routes/api/me/+server';
import { getDb } from '../../src/lib/server/db/client';
import { items } from '../../src/lib/server/db/schema';
import { localDateOf } from '../../src/lib/shared/dates';
import { purgeExpired } from '../../src/lib/server/items';
import { callRoute, makeUser } from './helpers';
import { disposeTestEnv, getTestEnv } from './setup';

afterAll(disposeTestEnv);

type Env = Awaited<ReturnType<typeof getTestEnv>>;
let env: Env;
let user: App.SessionUser;
const DAY = 86_400_000;

beforeEach(async () => {
	env = await getTestEnv();
	user = await makeUser(env, 'alex');
});

// Starts with a real RIFF....WEBP header, because the server checks the magic bytes.
const webp = (n = 16, type = 'image/webp') => {
	const bytes = new Uint8Array(Math.max(n, 12)).fill(7);
	bytes.set([...'RIFF'].map((c) => c.charCodeAt(0)), 0);
	bytes.set([...'WEBP'].map((c) => c.charCodeAt(0)), 8);
	return new File([bytes], 'x.webp', { type });
};

function meta(over: Record<string, unknown> = {}) {
	return {
		id: crypto.randomUUID(),
		itemDate: '2026-12-06',
		kind: 'card',
		title: 'Ticket',
		note: null,
		tag: 'concert',
		isPrivate: false,
		size: 'medium',
		aspect: 0.4,
		outline: null,
		capturedAt: Date.now(),
		timezone: 'UTC',
		hasBack: false,
		...over
	};
}

function form(m: Record<string, unknown>, parts: Record<string, File | null> = {}) {
	const f = new FormData();
	f.set('meta', JSON.stringify(m));
	f.set('front', parts.front ?? webp());
	f.set('thumb', parts.thumb ?? webp());
	if (parts.back) f.set('back', parts.back);
	return f;
}

const post = (u: App.SessionUser | null, body: FormData) =>
	callRoute(createItemRoute as never, { env, user: u, method: 'POST', body });
const json = async (r: Response) => r.json() as Promise<any>;

test('POST rejects bytes that are not a WebP even when labelled image/webp', async () => {
	const notWebp = new File([new Uint8Array(32).fill(1)], 'x.webp', { type: 'image/webp' });
	expect((await post(user, form(meta(), { front: notWebp }))).status).toBe(400);
});

test('POST creates the item, stores three R2 objects and sizes the card', async () => {
	const m = meta({ hasBack: true });
	const res = await post(user, form(m, { back: webp() }));
	expect(res.status).toBe(201);
	const { item } = await json(res);
	expect(item.widthMm).toBe(56);
	expect(item.heightMm).toBe(140);
	expect(item.frontUrl).toBe(`/api/images/u/${user.id}/${m.id}/front.webp`);
	for (const f of ['front', 'back', 'thumb']) {
		expect(await env.BUCKET.get(`u/${user.id}/${m.id}/${f}.webp`)).not.toBeNull();
	}
});

test('POST with the same id again returns 200 and creates no duplicate', async () => {
	const m = meta();
	expect((await post(user, form(m))).status).toBe(201);
	const again = await post(user, form(m));
	expect(again.status).toBe(200);
	expect((await json(again)).item.id).toBe(m.id);
	expect(await getDb(env).select().from(items)).toHaveLength(1);
});

test('POST with an id owned by another user is rejected', async () => {
	const other = await makeUser(env, 'other');
	const m = meta();
	await post(other, form(m));
	expect((await post(user, form(m))).status).toBe(400);
});

test('POST rejects non-WebP parts, oversize parts and a missing back', async () => {
	expect((await post(user, form(meta(), { front: webp(16, 'image/png') }))).status).toBe(400);
	expect((await post(user, form(meta(), { thumb: webp(2 * 1024 * 1024 + 1) }))).status).toBe(400);
	expect((await post(user, form(meta({ hasBack: true })))).status).toBe(400);
});

test('POST requires login', async () => {
	expect((await post(null, form(meta()))).status).toBe(401);
});

test('capturedDay follows the device timezone, not UTC', async () => {
	const m = meta({ capturedAt: Date.now(), timezone: 'Asia/Bangkok' });
	const { item } = await json(await post(user, form(m)));
	const row = (await getDb(env).select().from(items).where(eq(items.id, item.id)))[0];
	expect(row.capturedDay).toBe(localDateOf(m.capturedAt as number, 'Asia/Bangkok'));
});

test('GET lists own items only and hides trashed ones', async () => {
	const other = await makeUser(env, 'other');
	const mine = meta();
	await post(user, form(mine));
	await post(other, form(meta()));
	let list = (await json(await callRoute(listItems as never, { env, user }))).items;
	expect(list.map((i: any) => i.id)).toEqual([mine.id]);
	await callRoute(DELETE as never, { env, user, method: 'DELETE', params: { id: mine.id } });
	list = (await json(await callRoute(listItems as never, { env, user }))).items;
	expect(list).toHaveLength(0);
});

test('DELETE trashes, trash lists it, restore brings it back', async () => {
	const m = meta();
	await post(user, form(m));
	const del = await callRoute(DELETE as never, { env, user, method: 'DELETE', params: { id: m.id } });
	expect(del.status).toBe(204);
	const trash = (await json(await callRoute(trashRoute as never, { env, user }))).items;
	expect(trash.map((i: any) => i.id)).toEqual([m.id]);
	expect(trash[0].deletedAt).not.toBeNull();
	const restored = await callRoute(restoreRoute as never, { env, user, method: 'POST', params: { id: m.id } });
	expect(restored.status).toBe(200);
	const list = (await json(await callRoute(listItems as never, { env, user }))).items;
	expect(list).toHaveLength(1);
});

test('another user cannot trash my item', async () => {
	const other = await makeUser(env, 'other');
	const m = meta();
	await post(user, form(m));
	const res = await callRoute(DELETE as never, { env, user: other, method: 'DELETE', params: { id: m.id } });
	expect(res.status).toBe(404);
});

test('purgeExpired removes rows and R2 objects after 30 days, keeps them before', async () => {
	const m = meta();
	await post(user, form(m));
	await callRoute(DELETE as never, { env, user, method: 'DELETE', params: { id: m.id } });
	await purgeExpired(env, user.id, Date.now() + 29 * DAY);
	expect(await getDb(env).select().from(items)).toHaveLength(1);
	await purgeExpired(env, user.id, Date.now() + 31 * DAY);
	expect(await getDb(env).select().from(items)).toHaveLength(0);
	expect(await env.BUCKET.get(`u/${user.id}/${m.id}/front.webp`)).toBeNull();
});

test('PATCH itemDate moves the item to that month', async () => {
	const m = meta();
	await post(user, form(m));
	const res = await callRoute(PATCH as never, {
		env,
		user,
		method: 'PATCH',
		params: { id: m.id },
		body: JSON.stringify({ itemDate: '2026-11-02', title: 'Renamed' }),
		headers: { 'content-type': 'application/json' }
	});
	expect(res.status).toBe(200);
	const { item } = await json(res);
	expect(item.monthKey).toBe('2026-11');
	expect(item.title).toBe('Renamed');
});

test('/api/me streak is 2 after yesterday and today, longest stays 2 after a purge', async () => {
	const yesterday = meta({ capturedAt: Date.now() - DAY });
	const today = meta();
	await post(user, form(yesterday));
	await post(user, form(today));
	let me = await json(await callRoute(meRoute as never, { env, user }));
	expect(me.streak).toEqual({ current: 2, longest: 2 });
	await callRoute(DELETE as never, { env, user, method: 'DELETE', params: { id: yesterday.id } });
	await purgeExpired(env, user.id, Date.now() + 31 * DAY);
	me = await json(await callRoute(meRoute as never, { env, user }));
	expect(me.streak.longest).toBe(2);
});
