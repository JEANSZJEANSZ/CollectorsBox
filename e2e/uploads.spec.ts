import { expect, test, type Page } from '@playwright/test';
import { login, makePng } from './helpers';

/** Answers the first upload with a 400, then lets everything through. */
async function rejectOnce(page: Page) {
	let rejected = false;
	await page.route('**/api/items', async (route) => {
		if (route.request().method() !== 'POST' || rejected) return route.fallback();
		rejected = true;
		await route.fulfill({ status: 400, json: { message: 'nope' } });
	});
}

async function snap(page: Page, title: string) {
	await page.getByRole('button', { name: /Snap something/ }).click();
	await page.setInputFiles('[data-testid=capture-gallery-input]', { name: 'ticket.png', mimeType: 'image/png', buffer: makePng() });
	await page.getByRole('button', { name: 'Looks good' }).click();
	await page.getByRole('button', { name: 'Skip' }).click(); // blur
	await page.getByRole('button', { name: 'Skip' }).click(); // back
	await page.getByLabel('Title').fill(title);
	await page.getByRole('button', { name: 'Put it in the box' }).click();
}

const itemCount = async (page: Page) => ((await (await page.request.get('/api/items')).json()) as { items: unknown[] }).items.length;

test('a rejected upload is shown and can be tried again', async ({ page }) => {
	await rejectOnce(page);
	await login(page);
	await expect(page.locator('canvas')).toBeVisible();
	await page.waitForTimeout(1500);
	await expect(page.getByRole('button', { name: /didn't upload/ })).toHaveCount(0);
	await snap(page, 'Train ticket');

	await expect(page.getByText(/That one didn't upload/)).toBeVisible();
	await expect(page.getByText(/when you're back online/)).toHaveCount(0);
	expect(await itemCount(page)).toBe(0);

	await page.getByRole('button', { name: "1 keepsake didn't upload" }).click();
	const sheet = page.getByRole('dialog', { name: "Keepsakes that didn't upload" });
	await expect(sheet.getByText('Train ticket')).toBeVisible();
	await expect.poll(() => sheet.locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);

	await sheet.getByRole('button', { name: 'Try again' }).click();
	await expect(page.getByText(/Saved to .* box/)).toBeVisible();
	await expect(sheet).toHaveCount(0);
	await expect(page.getByRole('button', { name: /didn't upload/ })).toHaveCount(0);
	expect(await itemCount(page)).toBe(1);
});

test('a rejected upload survives a reload and is discarded only after confirming', async ({ page }) => {
	await rejectOnce(page);
	await login(page);
	await expect(page.locator('canvas')).toBeVisible();
	await page.waitForTimeout(1500);
	await snap(page, 'Blurry leaf');
	await expect(page.getByRole('button', { name: "1 keepsake didn't upload" })).toBeVisible();

	await page.reload();
	await page.getByRole('button', { name: "1 keepsake didn't upload" }).click();
	const sheet = page.getByRole('dialog', { name: "Keepsakes that didn't upload" });
	await sheet.getByRole('button', { name: 'Discard' }).click();
	await expect(sheet.getByText('This is the only copy.')).toBeVisible();
	await sheet.getByRole('button', { name: 'Keep it' }).click();
	await expect(sheet.getByText('Blurry leaf')).toBeVisible();
	await sheet.getByRole('button', { name: 'Discard' }).click();
	await sheet.getByRole('button', { name: 'Discard' }).click();
	await expect(sheet.getByText('Blurry leaf')).toHaveCount(0);
	await sheet.getByRole('button', { name: 'Close' }).click();
	await expect(page.getByRole('button', { name: /didn't upload/ })).toHaveCount(0);
});
