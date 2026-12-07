import { expect, test } from '@playwright/test';
import { login, seedItem } from './helpers';

test('invite, visit read-only, and lose access after removal', async ({ browser }) => {
	const stamp = Date.now();
	const anaCtx = await browser.newContext();
	const benCtx = await browser.newContext();
	const ana = await anaCtx.newPage();
	const ben = await benCtx.newPage();

	await login(ana, `ana-${stamp}`);
	await login(ben, `ben-${stamp}`);
	const anaId = ((await (await ana.request.get('/api/me')).json()) as { user: { id: string } }).user.id;
	const benId = ((await (await ben.request.get('/api/me')).json()) as { user: { id: string } }).user.id;

	// Ana invites, Ben accepts.
	await ana.goto('/friends');
	await ana.waitForLoadState('networkidle'); // wait for hydration before clicking
	await ana.getByRole('button', { name: 'Invite a friend' }).click();
	const link = await ana.getByLabel('Invite link').inputValue();
	await ben.goto(new URL(link).pathname);
	await ben.waitForLoadState('networkidle');
	await ben.getByRole('button', { name: `Add ana-${stamp} as a friend` }).click();
	await ben.waitForURL('**/friends');
	await expect(ben.getByText(`ana-${stamp}`)).toBeVisible();
	await expect(ben.getByText(/day streak/)).toBeVisible();

	// Ana has one public and one private item.
	await seedItem(ana, { title: 'public' });
	const priv = await seedItem(ana, { title: 'private' });
	await ana.request.patch(`/api/items/${priv}`, { data: { isPrivate: true } });

	// Ben visits: one item in the December box, and nothing is ever saved.
	let posts = 0;
	ben.on('request', (r) => {
		if (r.url().endsWith('/api/layout') && r.method() === 'POST') posts++;
	});
	await ben.goto(`/u/${anaId}`);
	await expect(ben.getByRole('heading', { name: `ana-${stamp}'s desk` })).toBeVisible();
	await expect(ben.locator('canvas')).toBeVisible();
	const dec = ben.getByRole('button', { name: 'Open DEC 2026 box, 1 item' });
	await expect(dec).toHaveCount(1);
	await dec.dispatchEvent('click');
	await ben.waitForTimeout(3500);
	expect(posts).toBe(0);
	await expect(ben.getByRole('button', { name: 'Open trash' })).toHaveCount(0);
	await expect(ben.getByRole('button', { name: /Snap something/ })).toHaveCount(0);

	// Ana removes Ben; Ben loses access at once.
	await ana.goto('/friends');
	await ana.waitForLoadState('networkidle');
	await ana.getByRole('button', { name: 'Remove friend' }).click();
	await expect(ana.getByText(`Remove ben-${stamp}? You'll stop seeing each other's desks.`)).toBeVisible();
	await ana.getByRole('button', { name: 'Remove', exact: true }).click();
	await expect(ana.getByText('No friends here yet')).toBeVisible();
	await ben.reload();
	await expect(ben.getByText("This desk isn't available.")).toBeVisible();
	expect(benId).toBeTruthy();

	await anaCtx.close();
	await benCtx.close();
});
