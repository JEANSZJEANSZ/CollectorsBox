import { describe, expect, it } from 'vitest';
import { DeskStore } from './desk.svelte';
import type { ItemDTO } from '#lib/shared/types';

function item(id: string, over: Partial<ItemDTO> = {}): ItemDTO {
	return {
		id,
		itemDate: '2026-12-06',
		monthKey: '2026-12',
		kind: 'card',
		title: null,
		note: null,
		tag: 'other',
		isPrivate: false,
		frontUrl: '',
		backUrl: null,
		thumbUrl: '',
		outline: null,
		widthMm: 80,
		heightMm: 140,
		capturedAt: 0,
		location: 'box',
		pos: null,
		rot: null,
		layoutUpdatedAt: null,
		deletedAt: null,
		...over
	};
}
const onDesk = (id: string, over: Partial<ItemDTO> = {}) =>
	item(id, { location: 'desk', pos: [0, 1, 0], rot: [0, 0, 0, 1], ...over });
const store = (items: ItemDTO[], readOnly = false) =>
	new DeskStore(items, { readOnly, now: () => 1000 });

describe('DeskStore', () => {
	it('openBox spills all boxed items of that month', () => {
		const s = store([item('a'), item('b'), item('c'), item('d', { monthKey: '2026-11' })]);
		const r = s.openBox('2026-12');
		expect(r.spilled.map((i) => i.id).sort()).toEqual(['a', 'b', 'c']);
		expect(r.leftInBox).toBe(0);
		expect(s.openMonth).toBe('2026-12');
		expect(s.deskCount).toBe(3);
		expect(s.boxItems('2026-12')).toHaveLength(0);
		expect(s.deskItems.every((i) => i.pos === null)).toBe(true);
	});
	it('respects the desk cap', () => {
		const items = Array.from({ length: 58 }, (_, i) => onDesk('d' + i, { monthKey: '2026-10' }));
		const s = store([...items, item('a'), item('b'), item('c')]);
		const r = s.openBox('2026-12');
		expect(r.spilled).toHaveLength(2);
		expect(r.leftInBox).toBe(1);
		expect(s.deskCount).toBe(60);
	});
	it('putBack returns only that months desk items', () => {
		const s = store([onDesk('a'), onDesk('b', { monthKey: '2026-11' })]);
		const u = s.putBack('2026-12');
		expect(u).toHaveLength(1);
		expect(u[0]).toMatchObject({ id: 'a', location: 'box', pos: null, rot: null, layoutUpdatedAt: 1000 });
		expect(s.deskCount).toBe(1);
	});
	it('tidyUp empties the desk', () => {
		const s = store([onDesk('a'), onDesk('b', { monthKey: '2026-11' })]);
		s.openBox('2026-12');
		const u = s.tidyUp();
		expect(u).toHaveLength(2);
		expect(s.deskCount).toBe(0);
		expect(s.openMonth).toBeNull();
	});
	it('setRestPose queues one update and keeps only the latest', () => {
		let t = 1;
		const s = new DeskStore([onDesk('a')], { readOnly: false, now: () => t++ });
		s.setRestPose('a', [1, 2, 3], [0, 0, 0, 1]);
		s.setRestPose('a', [4, 5, 6], [0, 0, 0, 1]);
		const u = s.pendingUpdates();
		expect(u).toHaveLength(1);
		expect(u[0].pos).toEqual([4, 5, 6]);
		expect(s.pendingUpdates()).toEqual([]);
		expect(s.setRestPose('missing', [0, 0, 0], [0, 0, 0, 1])).toBeNull();
	});
	it('openBox then rest pose saves location desk', () => {
		const s = store([item('a')]);
		s.openBox('2026-12');
		s.setRestPose('a', [1, 1, 1], [0, 0, 0, 1]);
		expect(s.pendingUpdates()[0]).toMatchObject({ id: 'a', location: 'desk', pos: [1, 1, 1] });
	});
	it('read-only store never reports updates but still moves locally', () => {
		const s = store([item('a'), onDesk('b')], true);
		s.openBox('2026-12');
		expect(s.setRestPose('a', [1, 1, 1], [0, 0, 0, 1])).toBeNull();
		expect(s.pendingUpdates()).toEqual([]);
		expect(s.deskCount).toBe(2);
	});
	it('monthsWithItems ignores other years', () => {
		const s = store([item('a'), item('b', { monthKey: '2025-03' })]);
		expect([...s.monthsWithItems(2026)]).toEqual(['2026-12']);
	});
	it('addItem goes to the box; removeItem/replaceItem work', () => {
		const s = store([]);
		s.addItem(item('a'));
		expect(s.boxItems('2026-12')).toHaveLength(1);
		s.replaceItem(item('a', { title: 'x' }));
		expect(s.items[0].title).toBe('x');
		s.removeItem('a');
		expect(s.items).toHaveLength(0);
	});
	it('celebrate files the item, shows its year and numbers every save', () => {
		const s = store([]);
		s.year = 2026;
		s.celebrate(item('a', { itemDate: '2024-03-01', monthKey: '2024-03' }));
		expect(s.year).toBe(2024);
		expect(s.boxItems('2024-03')).toHaveLength(1);
		const first = s.celebration!.n;
		s.celebrate(item('b'));
		expect(s.year).toBe(2026);
		expect(s.celebration!.n).toBeGreaterThan(first);
	});
	it('a finished celebration does not replay, end a newer one, or reuse its number', () => {
		const s = store([]);
		s.celebrate(item('a'));
		const first = s.celebration!.n;
		s.celebrate(item('b'));
		s.endCelebration(first);
		expect(s.celebration!.item.id).toBe('b');
		const second = s.celebration!.n;
		s.endCelebration(second);
		expect(s.celebration).toBeNull();
		s.celebrate(item('c'));
		expect(s.celebration!.n).toBeGreaterThan(second);
	});
});
