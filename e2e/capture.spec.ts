import { expect, test } from '@playwright/test';
import { login, makePng } from './helpers';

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
