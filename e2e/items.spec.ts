import { expect, test } from '@playwright/test';
import { login, seedItem } from './helpers';

test('bodies settle, save their pose, and come back asleep', async ({ page }) => {
	await login(page);
	const id = await seedItem(page);
	await page.reload();
	await expect(page.locator('canvas')).toBeVisible();

	const saved = page.waitForRequest((r) => r.url().endsWith('/api/layout') && r.method() === 'POST', { timeout: 30_000 });
	await page.getByRole('button', { name: 'Open DEC 2026 box' }).dispatchEvent('click');
	await saved;
	await page.waitForTimeout(1200); // let the debounced request finish

	const items = (await (await page.request.get('/api/items')).json()).items as { id: string; location: string; pos: number[] | null }[];
	const mine = items.find((i) => i.id === id)!;
	expect(mine.location).toBe('desk');
	expect(mine.pos).not.toBeNull();

	let posts = 0;
	page.on('request', (r) => {
		if (r.url().endsWith('/api/layout') && r.method() === 'POST') posts++;
	});
	await page.reload();
	await expect(page.locator('canvas')).toBeVisible();
	await page.waitForTimeout(2500);
	expect(posts).toBe(0); // restored bodies are asleep: nothing jumps, nothing is re-saved
});
