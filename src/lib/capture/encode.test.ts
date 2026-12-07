import { afterEach, describe, expect, test, vi } from 'vitest';
import { fitWithin } from './encode';

test('fitWithin caps the long edge and keeps the aspect ratio', () => {
	expect(fitWithin(4000, 3000, 1024)).toEqual({ width: 1024, height: 768 });
	expect(fitWithin(3000, 4000, 1024)).toEqual({ width: 768, height: 1024 });
});

test('fitWithin leaves small images alone', () => {
	expect(fitWithin(500, 300, 1024)).toEqual({ width: 500, height: 300 });
});

describe('encodeWebp', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.resetModules();
		vi.doUnmock('@jsquash/webp');
	});

	function stubSafariCanvas() {
		const getImageData = vi.fn(() => ({ data: new Uint8ClampedArray(8 * 4 * 4), width: 8, height: 4 }));
		class FakeCanvas {
			constructor(public width: number, public height: number) {}
			getContext() {
				return { putImageData: vi.fn(), drawImage: vi.fn(), getImageData, imageSmoothingQuality: 'low' };
			}
			convertToBlob() {
				return Promise.resolve(new Blob([new Uint8Array(4)], { type: 'image/png' }));
			}
		}
		vi.stubGlobal('OffscreenCanvas', FakeCanvas);
		vi.stubGlobal('ImageData', class { constructor(public data: Uint8ClampedArray, public width: number, public height: number) {} });
		return getImageData;
	}

	test('falls back to the WASM encoder when the canvas gives a PNG', async () => {
		const encode = vi.fn(async () => new Uint8Array([82, 73, 70, 70]).buffer);
		vi.doMock('@jsquash/webp', () => ({ encode }));
		stubSafariCanvas();
		const { encodeWebp } = await import('./encode');
		const out = await encodeWebp({ data: new Uint8ClampedArray(8 * 4 * 4), width: 8, height: 4 } as never, 1024, 0.85);
		expect(out.type).toBe('image/webp');
		expect(encode).toHaveBeenCalledTimes(1);
		const [img, opts] = encode.mock.calls[0] as unknown as [{ width: number; height: number }, { quality: number }];
		expect([img.width, img.height]).toEqual([8, 4]);
		expect(opts.quality).toBe(85);
	});

	test('gives encode_failed when the WASM encoder fails too', async () => {
		vi.doMock('@jsquash/webp', () => ({ encode: async () => { throw new Error('boom'); } }));
		stubSafariCanvas();
		const { encodeWebp } = await import('./encode');
		await expect(
			encodeWebp({ data: new Uint8ClampedArray(8 * 4 * 4), width: 8, height: 4 } as never, 1024)
		).rejects.toMatchObject({ code: 'encode_failed' });
	});
});
