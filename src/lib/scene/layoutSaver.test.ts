import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createLayoutSaver } from './layoutSaver';
import type { LayoutUpdate } from '#lib/shared/types';

const u = (id: string, t: number): LayoutUpdate => ({
	id,
	location: 'desk',
	pos: [0, 0, 0],
	rot: [0, 0, 0, 1],
	layoutUpdatedAt: t
});
const ok = (_u?: LayoutUpdate[]) => Promise.resolve(new Response('{}', { status: 200 }));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

test('5 schedules within the debounce make one post', async () => {
	const post = vi.fn(ok);
	let q = [u('a', 1)];
	const s = createLayoutSaver({
		drain: () => {
			const r = q;
			q = [];
			return r;
		},
		post
	});
	for (let i = 0; i < 5; i++) {
		s.schedule();
		await vi.advanceTimersByTimeAsync(100);
	}
	expect(post).not.toHaveBeenCalled();
	await vi.advanceTimersByTimeAsync(800);
	expect(post).toHaveBeenCalledTimes(1);
});

test('150 updates are sent as 100 + 50', async () => {
	const post = vi.fn(ok);
	let q = Array.from({ length: 150 }, (_, i) => u('i' + i, 1));
	const s = createLayoutSaver({
		drain: () => {
			const r = q;
			q = [];
			return r;
		},
		post
	});
	await s.flushNow();
	expect(post.mock.calls.map((c) => c[0]?.length)).toEqual([100, 50]);
});

test('failed post keeps updates; newer update for the same id wins', async () => {
	const post = vi
		.fn<(x: LayoutUpdate[]) => Promise<Response>>()
		.mockResolvedValueOnce(new Response('', { status: 500 }))
		.mockImplementation(ok);
	let q = [u('a', 1)];
	const s = createLayoutSaver({
		drain: () => {
			const r = q;
			q = [];
			return r;
		},
		post
	});
	await s.flushNow();
	q = [u('a', 5), u('b', 2)];
	await s.flushNow();
	const second = post.mock.calls[1][0];
	expect(second).toHaveLength(2);
	expect(second.find((x) => x.id === 'a')!.layoutUpdatedAt).toBe(5);
});

test('a thrown post (offline) keeps updates too', async () => {
	const post = vi
		.fn<(x: LayoutUpdate[]) => Promise<Response>>()
		.mockRejectedValueOnce(new Error('offline'))
		.mockImplementation(ok);
	let q = [u('a', 1)];
	const s = createLayoutSaver({ drain: () => q.splice(0), post });
	await s.flushNow();
	await s.flushNow();
	expect(post).toHaveBeenCalledTimes(2);
	expect(post.mock.calls[1][0][0].id).toBe('a');
});

test('dispose cancels a pending flush', async () => {
	const post = vi.fn(ok);
	const s = createLayoutSaver({ drain: () => [u('a', 1)], post });
	s.schedule();
	s.dispose();
	await vi.advanceTimersByTimeAsync(2000);
	expect(post).not.toHaveBeenCalled();
});
