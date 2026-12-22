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

test('keepsakes stay on the desk after a reload, even when the first frames are slow', async ({ page }) => {
	await login(page);
	for (let i = 0; i < 6; i++) await seedItem(page);
	await page.reload();
	await expect(page.locator('canvas')).toBeVisible();
	await page.getByRole('button', { name: 'Open DEC 2026 box' }).dispatchEvent('click');
	type Item = { id: string; pos: [number, number, number] | null };
	const load = async () => (await (await page.request.get('/api/items')).json()).items as Item[];
	await expect.poll(async () => (await load()).filter((i) => i.pos).length, { timeout: 30_000 }).toBe(6);

	await page.addInitScript(() => {
		const raf = window.requestAnimationFrame.bind(window);
		window.requestAnimationFrame = (cb) =>
			raf((t) => {
				if (performance.now() < 4000) for (const end = performance.now() + 120; performance.now() < end; );
				cb(t);
			});
	});
	await page.reload();
	await expect(page.locator('canvas')).toBeVisible();
	await page.waitForTimeout(6000);
	const live = await page.evaluate(() => {
		const bodies = (window as unknown as { __cbBodies: Map<string, { translation(): { x: number; y: number; z: number } }> }).__cbBodies;
		return [...bodies].map(([id, b]) => ({ id, ...b.translation() }));
	});
	const saved = await load();
	expect(live).toHaveLength(6);
	for (const b of live) {
		const [x, y, z] = saved.find((i) => i.id === b.id)!.pos!;
		expect(Math.hypot(b.x - x, b.y - y, b.z - z), `keepsake moved to y=${b.y.toFixed(1)}`).toBeLessThan(2);
	}
});
