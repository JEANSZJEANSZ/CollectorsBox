import { describe, expect, test } from 'vitest';
import { parseNewItemMeta, ValidationError } from './validate';

const NOW = Date.UTC(2026, 11, 6, 12, 0);
const base = () => ({
	id: '2b1c1c34-9d6e-4f0e-8d57-2f2b0a0a5b11',
	itemDate: '2026-12-06',
	kind: 'card',
	title: 'Concert',
	note: null,
	tag: 'concert',
	isPrivate: false,
	size: 'medium',
	aspect: 0.4,
	outline: null,
	capturedAt: NOW,
	timezone: 'Asia/Bangkok',
	hasBack: false
});
const bad = (patch: Record<string, unknown>) =>
	expect(() => parseNewItemMeta({ ...base(), ...patch }, NOW)).toThrow(ValidationError);

describe('parseNewItemMeta', () => {
	test('accepts a valid card', () => {
		expect(parseNewItemMeta(base(), NOW)).toEqual(base());
	});
	test('accepts a valid cutout', () => {
		const outline = [[0, 0], [1, 0], [1, 1], [0, 1]];
		const m = parseNewItemMeta({ ...base(), kind: 'cutout', outline }, NOW);
		expect(m.outline).toEqual(outline);
	});
	test('trims text and turns empty into null', () => {
		const m = parseNewItemMeta({ ...base(), title: '  hi  ', note: '   ' }, NOW);
		expect(m.title).toBe('hi');
		expect(m.note).toBeNull();
	});
	test('rejects bad ids, dates, kinds, tags and sizes', () => {
		bad({ id: 'nope' });
		bad({ itemDate: '2026-02-31' });
		bad({ itemDate: '06/12/2026' });
		bad({ kind: 'blob' });
		bad({ tag: 'party' });
		bad({ size: 'huge' });
	});
	test('rejects long text', () => {
		bad({ title: 'x'.repeat(81) });
		bad({ note: 'x'.repeat(1001) });
	});
	test('rejects bad aspect', () => {
		bad({ aspect: 0.01 });
		bad({ aspect: 21 });
		bad({ aspect: Number.NaN });
	});
	test('outline rules', () => {
		bad({ kind: 'card', outline: [[0, 0], [1, 0], [1, 1]] });
		bad({ kind: 'cutout', outline: null });
		bad({ kind: 'cutout', outline: [[0, 0], [1, 1]] });
		bad({ kind: 'cutout', outline: [[0, 0], [1, 0], [2, 1]] });
		bad({ kind: 'cutout', outline: Array.from({ length: 129 }, () => [0.5, 0.5]) });
	});
	test('capturedAt must be recent and not far in the future', () => {
		bad({ capturedAt: NOW - 31 * 86_400_000 });
		bad({ capturedAt: NOW + 2 * 86_400_000 });
	});
	test('rejects an unknown timezone', () => {
		bad({ timezone: 'Mars/Base' });
	});
});
