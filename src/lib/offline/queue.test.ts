// @vitest-environment node
import 'fake-indexeddb/auto';
import { beforeEach, expect, test, vi } from 'vitest';
import { clear as idbClear } from 'idb-keyval';
import { enqueueItem, flushQueue, pendingItems } from './queue';
import { newItemMeta } from '../capture/submit';

const blob = () => new Blob([new Uint8Array([1])], { type: 'image/webp' });
const entry = () => ({
	meta: newItemMeta({
		kind: 'card',
		title: null,
		note: null,
		tag: 'other',
		isPrivate: false,
		size: 'medium',
		aspect: 0.5,
		outline: null,
		hasBack: false
	}),
	files: { front: blob(), back: null, thumb: blob() }
});
const reply = (status: number, id = 'x') =>
	vi.fn().mockResolvedValue(new Response(JSON.stringify({ item: { id } }), { status }));

beforeEach(async () => {
	const { createStore } = await import('idb-keyval');
	void createStore;
	await idbClear(await queueStore());
});
async function queueStore() {
	return (await import('./queue')).queueStore;
}

test('a 201 empties the queue and returns the item', async () => {
	await enqueueItem(entry());
	const r = await flushQueue(reply(201));
	expect(r.uploaded).toHaveLength(1);
	expect(r.remaining).toBe(0);
	expect(await pendingItems()).toHaveLength(0);
});

test('a 200 (already existed) also removes the entry', async () => {
	await enqueueItem(entry());
	const r = await flushQueue(reply(200));
	expect(r.remaining).toBe(0);
});

test('a network error keeps the entry and counts the attempt', async () => {
	await enqueueItem(entry());
	await flushQueue(vi.fn().mockRejectedValue(new TypeError('offline')));
	const [p] = await pendingItems();
	expect(p.attempts).toBe(1);
	expect(p.failed).toBe(false);
});

test('a 500 keeps the entry', async () => {
	await enqueueItem(entry());
	const r = await flushQueue(reply(500));
	expect(r.remaining).toBe(1);
});

test('a 400 marks it failed and later flushes skip it', async () => {
	await enqueueItem(entry());
	await flushQueue(reply(400));
	const [p] = await pendingItems();
	expect(p.failed).toBe(true);
	const f = reply(201);
	await flushQueue(f);
	expect(f).not.toHaveBeenCalled();
});

test('a 401 stops and keeps everything', async () => {
	await enqueueItem(entry());
	await enqueueItem(entry());
	const f = reply(401);
	const r = await flushQueue(f);
	expect(f).toHaveBeenCalledTimes(1);
	expect(r.remaining).toBe(2);
});

test('two concurrent flushes send each item once', async () => {
	await enqueueItem(entry());
	const f = reply(201);
	await Promise.all([flushQueue(f), flushQueue(f)]);
	expect(f).toHaveBeenCalledTimes(1);
});

test('a cut-out outline survives the queue as plain data', async () => {
	const outline: [number, number][] = [[0.1, 0.2], [0.8, 0.2], [0.5, 0.9]];
	const e = entry();
	await enqueueItem({ ...e, meta: { ...e.meta, kind: 'cutout', outline } });
	const [stored] = await pendingItems();
	expect(stored.meta.outline).toEqual(outline);
});
