import { expect, test } from 'vitest';
import { buildItemUpload, newItemMeta } from './submit';

const input = {
	kind: 'card' as const,
	title: 'Ticket',
	note: null,
	tag: 'concert' as const,
	isPrivate: false,
	size: 'medium' as const,
	aspect: 0.4,
	outline: null,
	hasBack: false
};

test('newItemMeta defaults itemDate to local today and makes a uuid id', () => {
	const now = Date.UTC(2026, 11, 6, 17, 10);
	const m = newItemMeta(input, now);
	expect(m.id).toMatch(/^[0-9a-f-]{36}$/);
	expect(m.capturedAt).toBe(now);
	expect(m.outline).toBeNull();
	expect(m.itemDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
	expect(newItemMeta({ ...input, itemDate: '2026-11-02' }, now).itemDate).toBe('2026-11-02');
});

test('buildItemUpload includes back only when given and meta round-trips', () => {
	const meta = newItemMeta(input);
	const blob = new Blob([new Uint8Array([1])], { type: 'image/webp' });
	const without = buildItemUpload(meta, { front: blob, back: null, thumb: blob });
	expect(without.has('back')).toBe(false);
	expect(JSON.parse(String(without.get('meta')))).toEqual(meta);
	const withBack = buildItemUpload({ ...meta, hasBack: true }, { front: blob, back: blob, thumb: blob });
	expect(withBack.has('back')).toBe(true);
	expect(withBack.has('front') && withBack.has('thumb')).toBe(true);
});
