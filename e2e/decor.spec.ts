import { expect, test, type Page } from '@playwright/test';
import { login } from './helpers';

const saved = async (page: Page) => (await (await page.request.get('/api/me/decor')).json()).decor;
const openPanel = async (page: Page) => {
	await expect(page.locator('canvas')).toBeVisible(); // the page is interactive once the desk is drawn
	await page.getByRole('button', { name: 'Decorate', exact: true }).click();
	const panel = page.getByRole('dialog', { name: 'Decorate your desk' });
	await expect(panel).toBeVisible();
	return panel;
};

test('picked decor is saved with Done and is still there after a reload', async ({ page }) => {
	await login(page);
	let panel = await openPanel(page);
	await panel.getByRole('radio', { name: 'Sage' }).check();
	await panel.getByRole('tab', { name: 'Backdrop' }).click();
	await panel.getByRole('radio', { name: 'Lilac' }).check();
	await panel.getByRole('tab', { name: 'Extras' }).click();
	await panel.getByRole('checkbox', { name: 'Wall clock' }).check();
	await panel.getByRole('checkbox', { name: 'Rug', exact: true }).uncheck();
	await panel.getByRole('button', { name: 'Done' }).click();
	await expect(panel).toBeHidden();

	await page.reload();
	const now = await saved(page);
	expect(now).toMatchObject({ wall: 'sage', backdrop: 'lilac', props: expect.arrayContaining(['clock', 'cat']) });
	expect(now.props).not.toContain('rug');
	panel = await openPanel(page);
	await expect(panel.getByRole('radio', { name: 'Sage' })).toBeChecked();
});

test('closing with the X puts everything back', async ({ page }) => {
	await login(page);
	const before = await saved(page);
	let panel = await openPanel(page);
	await panel.getByRole('radio', { name: 'Dusk blue' }).check();
	await panel.getByRole('button', { name: 'Close without saving' }).click();
	await expect(panel).toBeHidden();

	expect(await saved(page)).toEqual(before);
	panel = await openPanel(page);
	await expect(panel.getByRole('radio', { name: 'Cream' })).toBeChecked();
});

test('a failed save keeps the panel open and says so', async ({ page }) => {
	await login(page);
	const panel = await openPanel(page);
	await page.route('**/api/me/decor', (r) => r.fulfill({ status: 500, body: '' }));
	await panel.getByRole('radio', { name: 'Sage' }).check();
	await panel.getByRole('button', { name: 'Done' }).click();
	await expect(panel.getByRole('alert')).toHaveText("Couldn't save your desk. Try again in a moment.");
	await expect(panel.getByRole('radio', { name: 'Sage' })).toBeChecked();
});
