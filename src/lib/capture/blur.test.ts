import { expect, test } from 'vitest';
import { pixelateRects } from './blur';
import type { Pixels } from './warp';

function noise(w: number, h: number): Pixels {
	const data = new Uint8ClampedArray(w * h * 4);
	for (let i = 0; i < w * h; i++) data.set([(i * 37) % 256, (i * 91) % 256, (i * 13) % 256, 255], i * 4);
	return { data, width: w, height: h };
}
const px = (p: Pixels, x: number, y: number) => [...p.data.slice((y * p.width + x) * 4, (y * p.width + x) * 4 + 4)];

test('every pixel in a cell equals the cell average', () => {
	const src = noise(48, 48);
	const out = pixelateRects(src, [{ x: 0, y: 0, w: 24, h: 24 }], 12);
	const first = px(out, 0, 0);
	for (const [x, y] of [[5, 5], [11, 11], [0, 11]]) expect(px(out, x, y)).toEqual(first);
	expect(px(out, 12, 0)).not.toEqual(first);
});

test('pixels outside the rects are unchanged and the input is not mutated', () => {
	const src = noise(48, 48);
	const copy = new Uint8ClampedArray(src.data);
	const out = pixelateRects(src, [{ x: 0, y: 0, w: 12, h: 12 }], 12);
	expect(px(out, 30, 30)).toEqual(px(src, 30, 30));
	expect(Array.from(src.data)).toEqual(Array.from(copy));
});

test('a rect partly outside the image does not throw', () => {
	const src = noise(20, 20);
	expect(() => pixelateRects(src, [{ x: 10, y: 10, w: 100, h: 100 }, { x: -5, y: -5, w: 8, h: 8 }], 12)).not.toThrow();
});
