import { expect, test } from '@playwright/test';
import { makeFriendsInDb, makeSignedInUser } from './previewAuth';
import { makePng, paintBackWall, seedItem } from './helpers';

const BASE = 'http://localhost:4173';

test('installable, opens offline, queues a capture, and never stores friends\' images', async ({ browser }) => {
	const ctx = await browser.newContext();
	const page = await ctx.newPage();
	const stamp = Date.now();
	await makeSignedInUser(ctx, `pwa-${stamp}`, BASE);

	// Manifest is linked and valid.
	await page.goto('/');
	await expect(page.locator('canvas')).toBeVisible();
	const manifestHref = await page.locator('link[rel=manifest]').getAttribute('href');
	const manifest = await (await page.request.get(manifestHref!)).json();
	expect(manifest).toMatchObject({ name: "Collector's Box", display: 'standalone', orientation: 'portrait', theme_color: '#3b2a20', background_color: '#f3ead8' });

	// Service worker takes control.
	await page.evaluate(() => navigator.serviceWorker.ready);
	await seedItem(page, { title: 'cached' });
	const ownPaint = await paintBackWall(page, '#2f6fb0');
	await page.reload();
	await page.waitForFunction(() => !!navigator.serviceWorker.controller);
	await page.reload(); // now served and recorded through the service worker
	await expect(page.locator('canvas')).toBeVisible();
	await page.waitForTimeout(1000);

	// Offline: the desk still opens.
	await ctx.setOffline(true);
	await page.reload();
	await expect(page.locator('canvas')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Tap to sit at the desk' })).toBeVisible({ timeout: 30_000 }); // the room came from the cache
	expect(await page.evaluate(async (url) => (await fetch(url)).status, ownPaint)).toBe(200); // and so did the painted wall

	// Capture offline: queued on the phone.
	await page.getByRole('button', { name: /Snap something/ }).click();
	await page.setInputFiles('input[type=file]', { name: 'ticket.png', mimeType: 'image/png', buffer: makePng() });
	await page.getByRole('button', { name: 'Looks good' }).click();
	await page.getByRole('button', { name: 'Skip' }).click();
	await page.getByRole('button', { name: 'Skip' }).click();
	await page.getByRole('button', { name: 'Put it in the box' }).click();
	await expect(page.getByText("Saved on your phone. It'll upload when you're back online.")).toBeVisible();

	// Back online: it uploads.
	await ctx.setOffline(false);
	await expect
		.poll(async () => ((await (await page.request.get('/api/items')).json()) as { items: unknown[] }).items.length, { timeout: 15_000 })
		.toBe(2);

	// A friend's desk never ends up in the own-images cache.
	const ownerCtx = await browser.newContext();
	const owner = await ownerCtx.newPage();
	const ownerId = await makeSignedInUser(ownerCtx, `owner-${stamp}`, BASE);
	await owner.goto('/');
	await seedItem(owner, { title: 'theirs' });
	const theirPaint = await paintBackWall(owner, '#2f6fb0');
	const visitorCtx = await browser.newContext();
	const visitor = await visitorCtx.newPage();
	const visitorId = await makeSignedInUser(visitorCtx, `visitor-${stamp}`, BASE);
	await makeFriendsInDb(ownerId, visitorId);
	await visitor.goto('/');
	await visitor.evaluate(() => navigator.serviceWorker.ready);
	const seen = visitor.waitForResponse((r) => r.url().endsWith(theirPaint) && r.ok());
	await visitor.goto(`/u/${ownerId}`);
	await seen;
	await expect(visitor.locator('canvas')).toBeVisible();
	await visitor.getByRole('button', { name: /Open DEC 2026 box/ }).dispatchEvent('click');
	await visitor.waitForTimeout(2500);
	const keys = await visitor.evaluate(async () => {
		const out: string[] = [];
		for (const name of await caches.keys()) for (const r of await (await caches.open(name)).keys()) out.push(`${name} ${r.url}`);
		return out;
	});
	expect(keys.filter((k) => k.includes('/api/images/'))).toEqual([]);
	expect(keys.some((k) => k.includes(ownerId))).toBe(false);

	await ctx.close();
	await ownerCtx.close();
	await visitorCtx.close();
});
