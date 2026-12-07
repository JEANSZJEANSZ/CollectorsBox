import { expect, test } from '@playwright/test';
import { login, seedItem } from './helpers';

type Items = { items: { id: string }[] };
const ids = async (page: import('@playwright/test').Page, url: string) =>
	((await (await page.request.get(url)).json()) as Items).items.map((i) => i.id);

test('trash, undo, and restore from the trash list', async ({ page }) => {
	await login(page);
	const id = await seedItem(page);
	await page.reload();
	await expect(page.locator('canvas')).toBeVisible();
	await page.waitForFunction(() => !!(window as unknown as { __cb?: unknown }).__cb);

	await page.evaluate((i) => (window as unknown as { __cb: { trash: (x: string) => unknown } }).__cb.trash(i), id);
	await expect(page.getByText('Moved to trash')).toBeVisible();
	expect(await ids(page, '/api/items')).not.toContain(id);
	expect(await ids(page, '/api/trash')).toContain(id);

	await page.getByRole('button', { name: 'Undo' }).click();
	await expect.poll(() => ids(page, '/api/items')).toContain(id);
	await expect(page.getByText('Moved to trash')).toBeHidden(); // client has put it back in the box

	await page.evaluate((i) => (window as unknown as { __cb: { trash: (x: string) => unknown } }).__cb.trash(i), id);
	await expect.poll(() => ids(page, '/api/trash')).toContain(id);
	await page.evaluate(() => document.querySelector<HTMLElement>('.toast')?.remove());
	// Opening the list is a tap on the 3D can; the hook for that is the can's accessible button below.
	await page.getByRole('button', { name: 'Open trash' }).click();
	await page.getByRole('button', { name: 'Restore' }).click();
	await expect.poll(() => ids(page, '/api/items')).toContain(id);
	await expect(page.getByText('Items here are deleted for good after 30 days.')).toBeVisible();
});
