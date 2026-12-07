import { applyHomography, computeHomography, invert3, type Pt } from './homography';

/** Structurally compatible with ImageData, so tests can use plain objects. */
export type Pixels = { data: Uint8ClampedArray; width: number; height: number };

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** Corners in order TL, TR, BR, BL, inset 12% from each edge. */
export function defaultCorners(w: number, h: number): Pt[] {
	const ix = Math.round(w * 0.12);
	const iy = Math.round(h * 0.12);
	return [
		{ x: ix, y: iy },
		{ x: w - ix, y: iy },
		{ x: w - ix, y: h - iy },
		{ x: ix, y: h - iy }
	];
}

export function outputSize(corners: Pt[], maxEdge = 1024): { width: number; height: number } {
	const [tl, tr, br, bl] = corners;
	let width = (dist(tl, tr) + dist(bl, br)) / 2;
	let height = (dist(tl, bl) + dist(tr, br)) / 2;
	const long = Math.max(width, height);
	if (long > maxEdge) {
		width = (width * maxEdge) / long;
		height = (height * maxEdge) / long;
	}
	return { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) };
}

/** Flattens the quad (TL, TR, BR, BL) of `source` into a width x height image, bilinear sampled. */
export function warpQuad(source: Pixels, corners: Pt[], width: number, height: number): Pixels {
	const rect: Pt[] = [
		{ x: 0, y: 0 },
		{ x: width - 1, y: 0 },
		{ x: width - 1, y: height - 1 },
		{ x: 0, y: height - 1 }
	];
	const h = computeHomography(rect, corners); // output pixel -> source pixel
	const out = new Uint8ClampedArray(width * height * 4);
	const { data, width: sw, height: sh } = source;
	const at = (x: number, y: number, c: number) => data[(y * sw + x) * 4 + c];
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const p = applyHomography(h, { x, y });
			const sx = Math.min(sw - 1, Math.max(0, p.x));
			const sy = Math.min(sh - 1, Math.max(0, p.y));
			const x0 = Math.floor(sx);
			const y0 = Math.floor(sy);
			const x1 = Math.min(sw - 1, x0 + 1);
			const y1 = Math.min(sh - 1, y0 + 1);
			const fx = sx - x0;
			const fy = sy - y0;
			for (let c = 0; c < 4; c++) {
				const top = at(x0, y0, c) * (1 - fx) + at(x1, y0, c) * fx;
				const bot = at(x0, y1, c) * (1 - fx) + at(x1, y1, c) * fx;
				out[(y * width + x) * 4 + c] = top * (1 - fy) + bot * fy;
			}
		}
	}
	return { data: out, width, height };
}

export { invert3 };
