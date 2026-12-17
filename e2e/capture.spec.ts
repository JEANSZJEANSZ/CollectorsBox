import { expect, test } from '@playwright/test';
import { login, makeObjectPng, makePng } from './helpers';

test('snap a keepsake: crop, skip blur and back, save', async ({ page }) => {
	await login(page);
	await expect(page.locator('canvas')).toBeVisible();
	await page.getByRole('button', { name: /Snap something/ }).click();
	await page.setInputFiles('[data-testid=capture-gallery-input]', { name: 'ticket.png', mimeType: 'image/png', buffer: makePng() });
	await page.getByRole('button', { name: 'Looks good' }).click();
	await page.getByRole('button', { name: 'Skip' }).click(); // blur
	await page.getByRole('button', { name: 'Skip' }).click(); // back
	await page.getByRole('button', { name: 'Put it in the box' }).click();

	const month = new Date().toLocaleString('en', { month: 'long' });
	await expect(page.getByText(`Saved to ${month} box ✨`)).toBeVisible({ timeout: 20_000 });
	await expect(page.getByTestId('streak')).toHaveText('1');

	const items = (await (await page.request.get('/api/items')).json()).items as { kind: string }[];
	expect(items).toHaveLength(1);
	expect(items[0].kind).toBe('card');
});

test('live camera preview shows and the shutter works', async ({ page }) => {
	await login(page);
	await expect(page.locator('canvas')).toBeVisible();
	await page.getByRole('button', { name: /Snap something/ }).click();
	const video = page.locator('video');
	await expect(video).toBeVisible();
	await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.videoWidth)).toBeGreaterThan(0);
	await page.getByRole('button', { name: 'Take photo' }).click();
	await expect(page.getByRole('button', { name: 'Looks good' })).toBeVisible();
});

test('the back photo offers cut out shape too', async ({ page }) => {
	await login(page);
	await expect(page.locator('canvas')).toBeVisible();
	await page.waitForTimeout(1500);
	await page.getByRole('button', { name: /Snap something/ }).click();
	await page.setInputFiles('[data-testid=capture-gallery-input]', { name: 'front.png', mimeType: 'image/png', buffer: makePng() });
	await page.getByRole('button', { name: 'Looks good' }).click();
	await page.getByRole('button', { name: 'Skip' }).click(); // blur
	await page.getByRole('button', { name: /Snap the back too/ }).click();
	await page.setInputFiles('[data-testid=capture-gallery-input]', { name: 'back.png', mimeType: 'image/png', buffer: makePng() });
	await expect(page.getByRole('button', { name: 'Cut out shape' })).toBeVisible();
});

test("saves when the browser can't encode WebP (Safari)", async ({ page }) => {
	// Safari answers a WebP request from a canvas with a PNG.
	await page.addInitScript(() => {
		const asPng = (type: string) => (type === 'image/webp' ? 'image/png' : type);
		const toBlob = HTMLCanvasElement.prototype.toBlob;
		HTMLCanvasElement.prototype.toBlob = function (cb, type, q) {
			return toBlob.call(this, cb, asPng(type ?? 'image/png'), q);
		};
		if (typeof OffscreenCanvas !== 'undefined') {
			const convert = OffscreenCanvas.prototype.convertToBlob;
			OffscreenCanvas.prototype.convertToBlob = function (o) {
				return convert.call(this, { ...o, type: asPng(o?.type ?? 'image/png') });
			};
		}
	});
	await login(page);
	await expect(page.locator('canvas')).toBeVisible();
	await page.waitForTimeout(1500);
	await page.getByRole('button', { name: /Snap something/ }).click();
	await page.setInputFiles('[data-testid=capture-gallery-input]', { name: 'ticket.png', mimeType: 'image/png', buffer: makePng() });
	await page.getByRole('button', { name: 'Looks good' }).click();
	await page.getByRole('button', { name: 'Skip' }).click(); // blur
	await page.getByRole('button', { name: 'Skip' }).click(); // back
	await page.getByRole('button', { name: 'Put it in the box' }).click();

	await expect(page.getByText(/Saved to .* box/)).toBeVisible({ timeout: 30_000 });
	const items = (await (await page.request.get('/api/items')).json()).items as { frontUrl: string }[];
	expect(items).toHaveLength(1);
	const res = await page.request.get(items[0].frontUrl);
	expect(res.status()).toBe(200);
	const head = (await res.body()).subarray(0, 12).toString('latin1');
	expect(head.slice(0, 4)).toBe('RIFF');
	expect(head.slice(8, 12)).toBe('WEBP');
});

test('save a cut-out keepsake', async ({ page }) => {
	await login(page);
	await expect(page.locator('canvas')).toBeVisible();
	await page.waitForTimeout(1500);
	await page.getByRole('button', { name: /Snap something/ }).click();
	await page.setInputFiles('[data-testid=capture-gallery-input]', { name: 'object.png', mimeType: 'image/png', buffer: makeObjectPng() });
	await page.getByRole('button', { name: 'Cut out shape' }).click();
	await page.getByRole('button', { name: 'Use this' }).click({ timeout: 120_000 });
	await page.getByRole('button', { name: 'Skip' }).click(); // blur
	await page.getByRole('button', { name: 'Skip' }).click(); // back
	await page.getByRole('button', { name: 'Put it in the box' }).click();

	const month = new Date().toLocaleString('en', { month: 'long' });
	await expect(page.getByText(`Saved to ${month} box ✨`)).toBeVisible({ timeout: 20_000 });

	const items = (await (await page.request.get('/api/items')).json()).items as { kind: string; outline: unknown[] }[];
	expect(items).toHaveLength(1);
	expect(items[0].kind).toBe('cutout');
	expect(items[0].outline.length).toBeGreaterThan(0);
});
