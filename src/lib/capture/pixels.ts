import type { Pixels } from './warp';

export function bitmapToPixels(bitmap: ImageBitmap): Pixels {
	const c = document.createElement('canvas');
	c.width = bitmap.width;
	c.height = bitmap.height;
	const ctx = c.getContext('2d', { willReadFrequently: true })!;
	ctx.drawImage(bitmap, 0, 0);
	const img = ctx.getImageData(0, 0, c.width, c.height);
	return { data: img.data, width: img.width, height: img.height };
}

export function drawPixels(canvas: HTMLCanvasElement, px: Pixels): void {
	canvas.width = px.width;
	canvas.height = px.height;
	canvas
		.getContext('2d')!
		.putImageData(new ImageData(px.data as Uint8ClampedArray<ArrayBuffer>, px.width, px.height), 0, 0);
}
