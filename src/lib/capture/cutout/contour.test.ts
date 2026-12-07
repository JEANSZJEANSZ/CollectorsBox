import { expect, test } from 'vitest';
import { largestOutline, normalizeOutline, outlineFromMask, simplify } from './contour';

function mask(w: number, h: number, inside: (x: number, y: number) => boolean) {
	const m = new Uint8ClampedArray(w * h);
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = inside(x, y) ? 255 : 0;
	return m;
}
const near = (p: { x: number; y: number }, x: number, y: number, tol = 1.5) =>
	Math.hypot(p.x - x, p.y - y) <= tol;

test('a filled square simplifies to its four corners', () => {
	const m = mask(100, 100, (x, y) => x >= 30 && x < 70 && y >= 30 && y < 70);
	const simple = simplify(largestOutline(m, 100, 100), 1.5);
	expect(simple).toHaveLength(4);
	for (const [x, y] of [[30, 30], [70, 30], [70, 70], [30, 70]]) {
		expect(simple.some((p) => near(p, x, y))).toBe(true);
	}
});

test('with two blobs the larger one wins', () => {
	const m = mask(100, 100, (x, y) => (x >= 5 && x < 15 && y >= 5 && y < 15) || (x >= 50 && x < 90 && y >= 50 && y < 90));
	const out = largestOutline(m, 100, 100);
	expect(out.every((p) => p.x >= 50 && p.y >= 50)).toBe(true);
});

test('an empty mask gives no outline', () => {
	const m = mask(50, 50, () => false);
	expect(largestOutline(m, 50, 50)).toEqual([]);
	expect(outlineFromMask(m, 50, 50)).toBeNull();
});

test('a tiny blob (under 2% of the image) is rejected', () => {
	const m = mask(100, 100, (x, y) => x >= 10 && x < 20 && y >= 10 && y < 20);
	expect(outlineFromMask(m, 100, 100)).toBeNull();
});

test('a circle simplifies to between 8 and 128 points', () => {
	const m = mask(120, 120, (x, y) => Math.hypot(x - 60, y - 60) <= 40);
	const r = outlineFromMask(m, 120, 120)!;
	expect(r.outline.length).toBeGreaterThanOrEqual(8);
	expect(r.outline.length).toBeLessThanOrEqual(128);
	expect(r.outline.every(([x, y]) => x >= 0 && x <= 1 && y >= 0 && y <= 1)).toBe(true);
});

test('normalizeOutline maps the bbox corners to 0 and 1', () => {
	const bbox = { x: 10, y: 20, w: 100, h: 50 };
	const n = normalizeOutline([{ x: 10, y: 20 }, { x: 110, y: 70 }], bbox);
	expect(n).toEqual([[0, 0], [1, 1]]);
});
