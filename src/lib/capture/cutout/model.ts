import type { InferenceSession } from 'onnxruntime-web';
import { CaptureError, MESSAGES } from '../decode';

const MODEL_URL = '/models/u2netp.onnx';
const SIZE = 320;
let session: InferenceSession | null = null;
let loading: Promise<void> | null = null;

async function fetchWithProgress(url: string, onProgress?: (f: number) => void): Promise<Uint8Array> {
	const res = await fetch(url);
	if (!res.ok || !res.body) throw new Error(`model fetch failed: ${res.status}`);
	const total = Number(res.headers.get('content-length')) || 0;
	const reader = res.body.getReader();
	const chunks: Uint8Array[] = [];
	let got = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		chunks.push(value);
		got += value.length;
		if (total) onProgress?.(Math.min(1, got / total));
	}
	const out = new Uint8Array(got);
	let off = 0;
	for (const c of chunks) {
		out.set(c, off);
		off += c.length;
	}
	onProgress?.(1);
	return out;
}

/** Loads the runtime and model once. Any failure becomes CaptureError('model_unavailable'). */
export function loadCutoutModel(onProgress?: (fraction: number) => void): Promise<void> {
	if (session) return Promise.resolve();
	loading ??= (async () => {
		try {
			const ort = await import('onnxruntime-web/wasm');
			ort.env.wasm.wasmPaths = '/ort/';
			ort.env.wasm.numThreads = 1;
			const bytes = await fetchWithProgress(MODEL_URL, onProgress);
			session = await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] });
		} catch {
			throw new CaptureError('model_unavailable', MESSAGES.model_unavailable);
		} finally {
			loading = null;
		}
	})();
	return loading;
}

function canvas(w: number, h: number): OffscreenCanvas | HTMLCanvasElement {
	if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	return c;
}

/** Subject mask (0–255) at the source image size. Call loadCutoutModel first. */
export async function cutoutMask(
	img: ImageBitmap
): Promise<{ mask: Uint8ClampedArray; width: number; height: number }> {
	if (!session) throw new CaptureError('model_unavailable', MESSAGES.model_unavailable);
	const ort = await import('onnxruntime-web/wasm');

	const c = canvas(SIZE, SIZE);
	const ctx = c.getContext('2d') as CanvasRenderingContext2D;
	ctx.drawImage(img, 0, 0, SIZE, SIZE);
	const rgba = ctx.getImageData(0, 0, SIZE, SIZE).data;
	const mean = [0.485, 0.456, 0.406];
	const std = [0.229, 0.224, 0.225];
	const input = new Float32Array(3 * SIZE * SIZE);
	for (let i = 0; i < SIZE * SIZE; i++) {
		for (let ch = 0; ch < 3; ch++) input[ch * SIZE * SIZE + i] = (rgba[i * 4 + ch] / 255 - mean[ch]) / std[ch];
	}
	const feeds = { [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, SIZE, SIZE]) };
	const out = await session.run(feeds);
	const raw = out[session.outputNames[0]].data as Float32Array;

	let min = Infinity;
	let max = -Infinity;
	for (const v of raw) {
		if (v < min) min = v;
		if (v > max) max = v;
	}
	const gray = new Uint8ClampedArray(SIZE * SIZE * 4);
	for (let i = 0; i < SIZE * SIZE; i++) {
		const g = max > min ? ((raw[i] - min) / (max - min)) * 255 : 0;
		gray.set([g, g, g, 255], i * 4);
	}
	const small = canvas(SIZE, SIZE);
	(small.getContext('2d') as CanvasRenderingContext2D).putImageData(new ImageData(gray, SIZE, SIZE), 0, 0);
	const big = canvas(img.width, img.height);
	const bctx = big.getContext('2d') as CanvasRenderingContext2D;
	bctx.imageSmoothingQuality = 'high';
	bctx.drawImage(small as CanvasImageSource, 0, 0, img.width, img.height);
	const px = bctx.getImageData(0, 0, img.width, img.height).data;
	const mask = new Uint8ClampedArray(img.width * img.height);
	for (let i = 0; i < mask.length; i++) mask[i] = px[i * 4];
	return { mask, width: img.width, height: img.height };
}
