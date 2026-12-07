import { expect, test } from '@playwright/test';
import { login, makePng } from './helpers';

test('snap a keepsake: crop, skip blur and back, save', async ({ page }) => {
	await login(page);
	await expect(page.locator('canvas')).toBeVisible();
	await page.getByRole('button', { name: /Snap something/ }).click();
	await page.setInputFiles('input[type=file]', { name: 'ticket.png', mimeType: 'image/png', buffer: makePng() });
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
