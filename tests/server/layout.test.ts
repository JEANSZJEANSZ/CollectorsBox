import { afterAll, beforeEach, expect, test } from 'vitest';
import { eq } from 'drizzle-orm';
import { POST } from '../../src/routes/api/layout/+server';
import { getDb } from '../../src/lib/server/db/client';
import { items } from '../../src/lib/server/db/schema';
import { DESK_CAP } from '../../src/lib/shared/sizes';
import { callRoute, makeItem, makeUser } from './helpers';
import { disposeTestEnv, getTestEnv } from './setup';

afterAll(disposeTestEnv);

let env: Awaited<ReturnType<typeof getTestEnv>>;
let user: App.SessionUser;

beforeEach(async () => {
	env = await getTestEnv();
	user = await makeUser(env, 'alex');
});

const Q = [0, 0, 0, 1];
const desk = (id: string, at: number, pos = [1, 2, 3]) => ({
	id,
	location: 'desk',
	pos,
	rot: Q,
	layoutUpdatedAt: at
});
const send = (u: App.SessionUser, updates: unknown[]) =>
	callRoute(POST as never, {
		env,
		user: u,
		method: 'POST',
		body: JSON.stringify({ updates }),
		headers: { 'content-type': 'application/json' }
	});
const row = async (id: string) =>
	(await getDb(env).select().from(items).where(eq(items.id, id)))[0];

test('moving an item to the desk stores pos and rot', async () => {
	const it = await makeItem(env, user.id);
	const res = await send(user, [desk(it.id, 1000, [5, 6, 7])]);
	expect(res.status).toBe(200);
	expect(await res.json()).toEqual({ applied: [it.id], skipped: [] });
	const r = await row(it.id);
	expect([r.location, r.posX, r.posY, r.posZ, r.rot]).toEqual(['desk', 5, 6, 7, JSON.stringify(Q)]);
	expect(r.layoutUpdatedAt).toBe(1000);
});

test('an older write never overwrites a newer one; equal is skipped; newer applies', async () => {
	const it = await makeItem(env, user.id);
	await send(user, [desk(it.id, 2000, [1, 1, 1])]);
	let res = (await (await send(user, [desk(it.id, 1000, [9, 9, 9])])).json()) as { applied: string[]; skipped: string[] };
	expect(res).toEqual({ applied: [], skipped: [it.id] });
	expect((await row(it.id)).posX).toBe(1);
	res = (await (await send(user, [desk(it.id, 2000, [9, 9, 9])])).json()) as { applied: string[]; skipped: string[] };
	expect(res.skipped).toEqual([it.id]);
	res = (await (await send(user, [desk(it.id, 3000, [9, 9, 9])])).json()) as { applied: string[]; skipped: string[] };
	expect(res.applied).toEqual([it.id]);
	expect((await row(it.id)).posX).toBe(9);
});

test("another user's item and a trashed item are skipped", async () => {
	const other = await makeUser(env, 'other');
	const theirs = await makeItem(env, other.id);
	const trashed = await makeItem(env, user.id, { deletedAt: Date.now() });
	const res = (await (await send(user, [desk(theirs.id, 1), desk(trashed.id, 1)])).json()) as { applied: string[]; skipped: string[] };
	expect(res.applied).toEqual([]);
	expect(res.skipped.sort()).toEqual([theirs.id, trashed.id].sort());
});

test('moving back to the box clears pos and rot', async () => {
	const it = await makeItem(env, user.id);
	await send(user, [desk(it.id, 1)]);
	await send(user, [{ id: it.id, location: 'box', pos: null, rot: null, layoutUpdatedAt: 2 }]);
	const r = await row(it.id);
	expect([r.location, r.posX, r.rot]).toEqual(['box', null, null]);
});

test('the 61st desk item is skipped', async () => {
	for (let i = 0; i < DESK_CAP; i++) {
		await makeItem(env, user.id, { location: 'desk', posX: 0, posY: 0, posZ: 0, rot: JSON.stringify(Q) });
	}
	const extra = await makeItem(env, user.id);
	const res = await (await send(user, [desk(extra.id, 5)])).json();
	expect(res).toEqual({ applied: [], skipped: [extra.id] });
	expect((await row(extra.id)).location).toBe('box');
});

test('invalid payloads are rejected with 400', async () => {
	const it = await makeItem(env, user.id);
	const many = Array.from({ length: 101 }, () => desk(it.id, 1));
	expect((await send(user, many)).status).toBe(400);
	expect((await send(user, [])).status).toBe(400);
	expect((await send(user, [{ id: it.id, location: 'desk', pos: null, rot: Q, layoutUpdatedAt: 1 }])).status).toBe(400);
	expect((await send(user, [{ id: it.id, location: 'desk', pos: [0, 0, 0], rot: [0, 0, 0, 5], layoutUpdatedAt: 1 }])).status).toBe(400);
	expect((await send(user, [{ id: it.id, location: 'desk', pos: [0, Infinity, 0], rot: Q, layoutUpdatedAt: 1 }])).status).toBe(400);
});

test('requires login', async () => {
	expect((await send(null as never, [])).status).toBe(401);
});
