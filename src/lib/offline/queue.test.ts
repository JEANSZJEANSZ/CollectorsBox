// @vitest-environment node
import 'fake-indexeddb/auto';
import { beforeEach, expect, test, vi } from 'vitest';
import { clear as idbClear } from 'idb-keyval';
import { discardItem, enqueueItem, failedItems, flushQueue, pendingItems, retryItem, startQueueSync } from './queue';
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

test('failedItems lists only what the server rejected', async () => {
	const bad = entry();
	await enqueueItem(bad);
	await flushQueue(reply(400));
	await enqueueItem(entry());
	expect((await failedItems()).map((e) => e.meta.id)).toEqual([bad.meta.id]);
});

test('retrying a rejected item uploads it and empties the queue', async () => {
	const e = entry();
	await enqueueItem(e);
	await flushQueue(reply(400));
	const r = await retryItem(e.meta.id, reply(201, e.meta.id));
	expect(r.uploaded.map((i) => i.id)).toEqual([e.meta.id]);
	expect(await pendingItems()).toHaveLength(0);
});

test('a retry that is rejected again is listed again', async () => {
	const e = entry();
	await enqueueItem(e);
	await flushQueue(reply(400));
	await retryItem(e.meta.id, reply(422));
	expect(await failedItems()).toHaveLength(1);
});

test('a retry without a connection leaves it waiting, no longer failed', async () => {
	const e = entry();
	await enqueueItem(e);
	await flushQueue(reply(400));
	await retryItem(e.meta.id, vi.fn().mockRejectedValue(new TypeError('offline')));
	expect(await failedItems()).toHaveLength(0);
	expect(await pendingItems()).toHaveLength(1);
});

test('a retry leaves the other rejected items alone', async () => {
	const a = entry();
	const b = entry();
	await enqueueItem(a);
	await enqueueItem(b);
	await flushQueue(vi.fn().mockImplementation(async () => new Response('{}', { status: 400 })));
	const f = reply(201, a.meta.id);
	await retryItem(a.meta.id, f);
	expect(f).toHaveBeenCalledTimes(1);
	expect((await failedItems()).map((e) => e.meta.id)).toEqual([b.meta.id]);
});

test('retrying something already gone does not bring it back', async () => {
	await retryItem('gone', reply(201));
	expect(await pendingItems()).toHaveLength(0);
});

test('discard removes a rejected item, and never one that is still waiting', async () => {
	const bad = entry();
	await enqueueItem(bad);
	await flushQueue(reply(400));
	const waiting = entry();
	await enqueueItem(waiting);
	await discardItem(bad.meta.id);
	await discardItem(waiting.meta.id);
	expect((await pendingItems()).map((e) => e.meta.id)).toEqual([waiting.meta.id]);
});

test('queue sync reports rejected items after a flush', async () => {
	const e = entry();
	await enqueueItem(e);
	const target = { addEventListener: vi.fn(), removeEventListener: vi.fn(), visibilityState: 'visible' };
	vi.stubGlobal('window', target);
	vi.stubGlobal('document', target);
	vi.stubGlobal('fetch', reply(400));
	const onUploaded = vi.fn();
	const onFailed = vi.fn();
	const stop = startQueueSync(onUploaded, onFailed);
	await vi.waitFor(() => expect(onFailed).toHaveBeenCalledTimes(1));
	expect(onFailed.mock.calls[0][0]).toHaveLength(1);
	expect(onFailed.mock.calls[0][0][0].meta.id).toBe(e.meta.id);
	expect(onUploaded).not.toHaveBeenCalled();
	stop();
	vi.unstubAllGlobals();
});
