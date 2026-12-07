import { afterEach, expect, test, vi } from 'vitest';
import { CaptureError, decodeImage } from './decode';

afterEach(() => vi.unstubAllGlobals());

const bitmap = (width: number, height: number) => ({ width, height, close() {} });

test('undecodable bytes give unsupported_format', async () => {
	vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('bad')));
	await expect(decodeImage(new Blob([new Uint8Array([1, 2, 3])]))).rejects.toMatchObject({
		code: 'unsupported_format'
	});
	await expect(decodeImage(new Blob([]))).rejects.toBeInstanceOf(CaptureError);
});

test('a 4000x3000 photo is downscaled so the long edge is 2048', async () => {
	const fn = vi.fn().mockResolvedValueOnce(bitmap(4000, 3000)).mockResolvedValueOnce(bitmap(2048, 1536));
	vi.stubGlobal('createImageBitmap', fn);
	const out = await decodeImage(new Blob([new Uint8Array([1])]));
	expect(fn.mock.calls[1][1]).toMatchObject({ resizeWidth: 2048, resizeHeight: 1536, imageOrientation: 'from-image' });
	expect(out.width).toBe(2048);
});

test('a small enough photo is used as is', async () => {
	const fn = vi.fn().mockResolvedValue(bitmap(800, 600));
	vi.stubGlobal('createImageBitmap', fn);
	const out = await decodeImage(new Blob([new Uint8Array([1])]));
	expect(fn).toHaveBeenCalledTimes(1);
	expect(out.width).toBe(800);
});

test('a tiny photo gives too_small', async () => {
	vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(bitmap(150, 100)));
	await expect(decodeImage(new Blob([new Uint8Array([1])]))).rejects.toMatchObject({ code: 'too_small' });
});
