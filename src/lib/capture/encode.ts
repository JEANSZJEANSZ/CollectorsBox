import { CaptureError, MESSAGES } from './decode';
import type { Pixels } from './warp';

export function fitWithin(w: number, h: number, maxEdge: number): { width: number; height: number } {
	const long = Math.max(w, h);
	if (long <= maxEdge) return { width: w, height: h };
	const s = maxEdge / long;
	return { width: Math.round(w * s), height: Math.round(h * s) };
}

type Source = Pixels | ImageBitmap;

function isPixels(s: Source): s is Pixels {
	return 'data' in s;
}

function makeCanvas(w: number, h: number): OffscreenCanvas | HTMLCanvasElement {
	if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	return c;
}

async function toBlob(c: OffscreenCanvas | HTMLCanvasElement, quality: number): Promise<Blob> {
	if ('convertToBlob' in c) return c.convertToBlob({ type: 'image/webp', quality });
	return new Promise((resolve, reject) =>
		c.toBlob((b) => (b ? resolve(b) : reject(new Error('no blob'))), 'image/webp', quality)
	);
}

/** Scales to maxEdge and encodes WebP. Browsers that cannot encode WebP give unsupported_format. */
export async function encodeWebp(src: Source, maxEdge: number, quality = 0.85): Promise<Blob> {
	const { width, height } = fitWithin(src.width, src.height, maxEdge);
	const full = makeCanvas(src.width, src.height);
	const fctx = full.getContext('2d') as CanvasRenderingContext2D;
	if (isPixels(src)) fctx.putImageData(new ImageData(src.data as Uint8ClampedArray<ArrayBuffer>, src.width, src.height), 0, 0);
	else fctx.drawImage(src, 0, 0);
	let target = full;
	if (width !== src.width || height !== src.height) {
		target = makeCanvas(width, height);
		const tctx = target.getContext('2d') as CanvasRenderingContext2D;
		tctx.imageSmoothingQuality = 'high';
		tctx.drawImage(full as CanvasImageSource, 0, 0, width, height);
	}
	for (const q of [quality, 0.8]) {
		const blob = await toBlob(target, q);
		if (blob.type === 'image/webp') return blob;
	}
	throw new CaptureError('unsupported_format', MESSAGES.unsupported_format);
}

export async function encodeSet(
	front: Source,
	back: Source | null
): Promise<{ front: Blob; back: Blob | null; thumb: Blob }> {
	return {
		front: await encodeWebp(front, 1024),
		back: back ? await encodeWebp(back, 1024) : null,
		thumb: await encodeWebp(front, 256, 0.8)
	};
}
