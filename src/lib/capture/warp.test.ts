import { expect, test } from 'vitest';
import type { Pt } from './homography';
import { defaultCorners, outputSize, warpQuad, type Pixels } from './warp';

function image(w: number, h: number, fn: (x: number, y: number) => [number, number, number]): Pixels {
	const data = new Uint8ClampedArray(w * h * 4);
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			const [r, g, b] = fn(x, y);
			data.set([r, g, b, 255], (y * w + x) * 4);
		}
	return { data, width: w, height: h };
}
const px = (img: Pixels, x: number, y: number) => [...img.data.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 3)];

test('warping the full image onto itself keeps every pixel', () => {
	const src = image(4, 4, (x, y) => ((x + y) % 2 ? [255, 255, 255] : [0, 0, 0]));
	const full: Pt[] = [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 3 }, { x: 0, y: 3 }];
	const out = warpQuad(src, full, 4, 4);
	expect(Array.from(out.data)).toEqual(Array.from(src.data));
});

test('a red left half stays on the left after a 2x downscale warp', () => {
	const src = image(200, 100, (x) => (x < 100 ? [255, 0, 0] : [0, 0, 255]));
	const full: Pt[] = [{ x: 0, y: 0 }, { x: 199, y: 0 }, { x: 199, y: 99 }, { x: 0, y: 99 }];
	const out = warpQuad(src, full, 100, 50);
	expect(px(out, 10, 25)).toEqual([255, 0, 0]);
	expect(px(out, 90, 25)).toEqual([0, 0, 255]);
});

test('outputSize averages opposite edges and caps the long edge', () => {
	const q = (w: number, h: number): Pt[] => [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
	expect(outputSize(q(300, 100), 1024)).toEqual({ width: 300, height: 100 });
	expect(outputSize(q(3000, 1000), 1024)).toEqual({ width: 1024, height: 341 });
});

test('defaultCorners is a centered rectangle inset 12%', () => {
	const c = defaultCorners(1000, 500);
	expect(c[0]).toEqual({ x: 120, y: 60 });
	expect(c[2]).toEqual({ x: 880, y: 440 });
});
