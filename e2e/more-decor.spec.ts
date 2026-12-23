import { expect, test, type Page } from '@playwright/test';
import { login } from './helpers';

type Frame = { left: number; top: number; right: number; bottom: number };
const saved = async (page: Page) => (await (await page.request.get('/api/me/decor')).json()).decor;
const frame = (page: Page, id: string) => page.evaluate((id) => (window as unknown as { __cbPieces: () => Record<string, Frame> }).__cbPieces()[id], id);

async function openPanel(page: Page) {
	await expect(page.getByRole('button', { name: 'Tap to sit at the desk' })).toBeVisible({ timeout: 30_000 });
	await page.getByRole('button', { name: 'Decorate', exact: true }).click();
	return page.getByRole('dialog', { name: 'Decorate your desk' });
}

test('a new piece comes out of the basket, is placed, and is still there after a reload', async ({ page }) => {
	await login(page);
	expect((await saved(page)).props).not.toContain('globe');
	let panel = await openPanel(page);
	await panel.getByRole('button', { name: 'Arrange the room' }).click();
	await panel.getByRole('button', { name: 'Take out Record player' }).click();
	await expect(page.getByRole('combobox', { name: 'Piece' })).toHaveValue('records');
	await panel.getByRole('button', { name: 'Take out Globe' }).click();
	await expect(panel.getByRole('button', { name: 'Take out Globe' })).toBeHidden();
	await panel.getByRole('combobox', { name: 'Place on' }).selectOption({ label: 'On: floor' });

	await page.waitForTimeout(2000); // the camera glides
	const f = await frame(page, 'globe');
	const [x, y] = [(f.left + f.right) / 2, (f.top + f.bottom) / 2];
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x - 30, y + 25, { steps: 6 });
	await page.mouse.up();
	await panel.getByRole('button', { name: 'Done' }).click();
	await expect(panel).toBeHidden();

	const decor = await saved(page);
	expect(decor.props).toEqual(expect.arrayContaining(['records', 'globe']));
	expect(Object.keys(decor.layout)).toEqual(['globe']); // the record player is at its own spot
	expect(decor.layout.globe.on).toBe('floor');

	await page.reload();
	panel = await openPanel(page);
	await panel.getByRole('button', { name: 'Arrange the room' }).click();
	await expect(panel.getByRole('button', { name: 'Take out Guitar' })).toBeVisible();
	await expect(panel.getByRole('button', { name: 'Take out Globe' })).toBeHidden();
	expect(await frame(page, 'globe')).toBeDefined();
	expect((await saved(page)).layout).toEqual(decor.layout);
});

test('the cat gets another coat, as long as it is in the room', async ({ page }) => {
	await login(page);
	let panel = await openPanel(page);
	await panel.getByRole('tab', { name: 'Extras' }).click();
	const coats = panel.getByRole('radiogroup', { name: "The cat's coat" });
	await expect(coats.getByRole('radio')).toHaveCount(5);
	await expect(coats.getByRole('radio', { name: 'Ginger' })).toBeChecked();
	await panel.getByRole('checkbox', { name: 'Sleeping cat' }).uncheck();
	await expect(coats).toBeHidden();
	await panel.getByRole('checkbox', { name: 'Sleeping cat' }).check();
	await coats.getByRole('radio', { name: 'Black' }).check();
	await panel.getByRole('button', { name: 'Done' }).click();
	await expect(panel).toBeHidden();
	expect((await saved(page)).coat).toBe('black');

	await page.reload();
	panel = await openPanel(page);
	await panel.getByRole('tab', { name: 'Extras' }).click();
	await expect(panel.getByRole('radio', { name: 'Black' })).toBeChecked();
});

test('the full basket and the extras fit a phone', async ({ browser }) => {
	const page = await (await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 400, height: 800 } })).newPage();
	await login(page);
	const panel = await openPanel(page);
	const sideways = () => panel.evaluate((el) => [el, ...el.querySelectorAll('.options, .basket, .things')].filter((e) => e.scrollWidth > e.clientWidth + 1).length);
	await panel.getByRole('tab', { name: 'Extras' }).click();
	expect(await sideways()).toBe(0);
	await panel.getByRole('checkbox', { name: 'Bunting' }).check();
	await panel.getByRole('button', { name: 'Arrange the room' }).click();
	expect(await sideways()).toBe(0);
	const last = panel.getByRole('button', { name: 'Take out Wall clock' });
	await last.scrollIntoViewIfNeeded();
	await expect(last).toBeInViewport({ ratio: 0.95 });
	await expect(panel.getByRole('button', { name: 'Undo' })).toBeInViewport(); // the tools stay put
	await page.context().close();
});
