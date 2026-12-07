import type { Pixels } from './warp';

export type Rect = { x: number; y: number; w: number; h: number };

/** Pixelates the rects (unrecoverable, unlike a light blur). Returns a copy; the input is untouched. */
export function pixelateRects(img: Pixels, rects: Rect[], block = 12): Pixels {
	const data = new Uint8ClampedArray(img.data);
	const { width, height } = img;
	for (const r of rects) {
		const x0 = Math.max(0, Math.floor(r.x));
		const y0 = Math.max(0, Math.floor(r.y));
		const x1 = Math.min(width, Math.ceil(r.x + r.w));
		const y1 = Math.min(height, Math.ceil(r.y + r.h));
		for (let by = y0; by < y1; by += block) {
			for (let bx = x0; bx < x1; bx += block) {
				const ex = Math.min(bx + block, x1);
				const ey = Math.min(by + block, y1);
				const sum = [0, 0, 0, 0];
				let n = 0;
				for (let y = by; y < ey; y++)
					for (let x = bx; x < ex; x++) {
						for (let c = 0; c < 4; c++) sum[c] += img.data[(y * width + x) * 4 + c];
						n++;
					}
				const avg = sum.map((s) => s / n);
				for (let y = by; y < ey; y++)
					for (let x = bx; x < ex; x++) for (let c = 0; c < 4; c++) data[(y * width + x) * 4 + c] = avg[c];
			}
		}
	}
	return { data, width, height };
}
