import type { Pixels } from './warp';

const PAPER: [number, number, number] = [0xfb, 0xf4, 0xe4];

/** Bilinear resize of `src` into the rect (ox, oy, w, h) of `dst`. Alpha is interpolated too. */
function resizeInto(src: Pixels, dst: Pixels, ox: number, oy: number, w: number, h: number): void {
	for (let y = 0; y < h; y++) {
		const sy = Math.min(src.height - 1, Math.max(0, ((y + 0.5) * src.height) / h - 0.5));
		const y0 = Math.floor(sy);
		const y1 = Math.min(src.height - 1, y0 + 1);
		const fy = sy - y0;
		for (let x = 0; x < w; x++) {
			const sx = Math.min(src.width - 1, Math.max(0, ((x + 0.5) * src.width) / w - 0.5));
			const x0 = Math.floor(sx);
			const x1 = Math.min(src.width - 1, x0 + 1);
			const fx = sx - x0;
			const o = ((oy + y) * dst.width + ox + x) * 4;
			for (let c = 0; c < 4; c++) {
				const a = src.data[(y0 * src.width + x0) * 4 + c] * (1 - fx) + src.data[(y0 * src.width + x1) * 4 + c] * fx;
				const b = src.data[(y1 * src.width + x0) * 4 + c] * (1 - fx) + src.data[(y1 * src.width + x1) * 4 + c] * fx;
				dst.data[o + c] = Math.round(a * (1 - fy) + b * fy);
			}
		}
	}
}

/**
 * Sizes a back photo to the front image, so both faces share one box on the 3D object.
 * cutout front: stretch to the front's size. card front: fit (aspect kept, centred) on paper.
 */
export function fitBack(back: Pixels, front: Pixels, frontKind: 'card' | 'cutout'): Pixels {
	const { width: W, height: H } = front;
	const out: Pixels = { data: new Uint8ClampedArray(W * H * 4), width: W, height: H };
	if (frontKind === 'cutout') {
		resizeInto(back, out, 0, 0, W, H);
		return out;
	}
	for (let i = 0; i < W * H; i++) {
		out.data[i * 4] = PAPER[0];
		out.data[i * 4 + 1] = PAPER[1];
		out.data[i * 4 + 2] = PAPER[2];
		out.data[i * 4 + 3] = 255;
	}
	const s = Math.min(W / back.width, H / back.height);
	const w = Math.max(1, Math.round(back.width * s));
	const h = Math.max(1, Math.round(back.height * s));
	const ox = Math.floor((W - w) / 2);
	const oy = Math.floor((H - h) / 2);
	const fitted: Pixels = { data: new Uint8ClampedArray(w * h * 4), width: w, height: h };
	resizeInto(back, fitted, 0, 0, w, h);
	// composite over paper so transparent cut-out margins show paper, not black
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			const i = (y * w + x) * 4;
			const o = ((oy + y) * W + ox + x) * 4;
			const a = fitted.data[i + 3] / 255;
			for (let c = 0; c < 3; c++) out.data[o + c] = Math.round(fitted.data[i + c] * a + PAPER[c] * (1 - a));
		}
	return out;
}
