import { describe, expect, it } from 'vitest';
import { fitBack } from './fitBack';
import type { Pixels } from './warp';

function solid(w: number, h: number, rgba: [number, number, number, number]): Pixels {
	const data = new Uint8ClampedArray(w * h * 4);
	for (let i = 0; i < w * h; i++) data.set(rgba, i * 4);
	return { data, width: w, height: h };
}
const px = (p: Pixels, x: number, y: number) => Array.from(p.data.slice((y * p.width + x) * 4, (y * p.width + x) * 4 + 4));

describe('fitBack', () => {
	it('stretches to the front size for a cutout front', () => {
		const out = fitBack(solid(10, 10, [10, 20, 30, 255]), solid(40, 20, [0, 0, 0, 255]), 'cutout');
		expect([out.width, out.height]).toEqual([40, 20]);
		expect(px(out, 0, 0)).toEqual([10, 20, 30, 255]);
		expect(px(out, 39, 19)).toEqual([10, 20, 30, 255]);
	});

	it('keeps transparency when stretching for a cutout front', () => {
		const out = fitBack(solid(4, 4, [10, 20, 30, 0]), solid(8, 8, [0, 0, 0, 255]), 'cutout');
		expect(px(out, 3, 3)[3]).toBe(0);
	});

	it('centres on paper with margins for a card front', () => {
		const out = fitBack(solid(10, 10, [10, 20, 30, 255]), solid(40, 20, [0, 0, 0, 255]), 'card');
		expect([out.width, out.height]).toEqual([40, 20]);
		expect(px(out, 0, 10)).toEqual([0xfb, 0xf4, 0xe4, 255]);
		expect(px(out, 39, 10)).toEqual([0xfb, 0xf4, 0xe4, 255]);
		expect(px(out, 20, 10)).toEqual([10, 20, 30, 255]);
	});
});
