import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { login } from './helpers';

interface Frame { left: number; top: number; right: number; bottom: number }
const frame = (page: Page, id: string) => page.evaluate((id) => (window as unknown as { __cbPieces: () => Record<string, Frame> }).__cbPieces()[id], id);
const wide = (f: Frame) => f.right - f.left;
const middle = (f: Frame) => ({ x: (f.left + f.right) / 2, y: (f.top + f.bottom) / 2 });
const back = (page: Page) => page.getByRole('button', { name: 'Zoom back out' });
const sit = (page: Page) => page.getByRole('button', { name: 'Tap to sit at the desk' });
const shoot = async (page: Page, name: string) => {
	if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/look-${name}.png` });
};
async function open(page: Page, clock = '10:30') {
	await login(page);
	await page.goto(`/?clock=${clock}`);
	await expect(sit(page)).toBeVisible({ timeout: 30_000 });
	await page.waitForLoadState('networkidle');
}
async function arrange(page: Page) {
	await page.getByRole('button', { name: 'Decorate', exact: true }).click();
	const panel = page.getByRole('dialog', { name: 'Decorate your desk' });
	await panel.getByRole('button', { name: 'Arrange the room' }).click();
	await expect.poll(() => frame(page, 'chair').then(Boolean)).toBe(true);
	await page.waitForTimeout(1800);
	return panel;
}
async function drag(page: Page, dx: number, dy: number, from = { x: 200, y: 640 }) {
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(from.x + dx, from.y + dy, { steps: 8 });
	await page.mouse.up();
}
/** Two fingers, from one pair of spots to another. */
async function pinch(cdp: CDPSession, from: [number, number][], to: [number, number][]) {
	const at = (k: number) => from.map(([x, y], id) => ({ id, x: x + (to[id][0] - x) * k, y: y + (to[id][1] - y) * k }));
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0).slice(0, 1) });
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
	for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i / 8) });
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('looking round the room: zoom, turn, and back', async ({ page }) => {
	test.setTimeout(120_000);
	await open(page);
	await shoot(page, 'home');
	await expect(back(page)).toBeHidden();
	await page.mouse.move(120, 330);
	for (let i = 0; i < 5; i++) await page.mouse.wheel(0, -200);
	await expect(back(page)).toBeVisible();
	await page.waitForTimeout(1500);
	await shoot(page, 'window');
	await drag(page, -150, 0);
	await page.waitForTimeout(1500);
	await shoot(page, 'window-turned');
	await expect(page.getByRole('button', { name: 'See the whole room' })).toBeHidden(); // the drag didn't count as a tap
	await expect(sit(page)).toBeHidden(); // nothing in front of the view
	await back(page).click();
	await expect(back(page)).toBeHidden();
	await page.keyboard.press('+');
	await expect(back(page)).toBeVisible();
	await page.keyboard.press('0');
	await expect(back(page)).toBeHidden();
	// A tap still goes to the desk.
	await sit(page).click();
	await expect(page.getByRole('button', { name: 'See the whole room' })).toBeVisible();
	await page.waitForTimeout(2000);
	await page.mouse.move(200, 400);
	for (let i = 0; i < 3; i++) await page.mouse.wheel(0, -200);
	await expect(back(page)).toBeVisible();
	await page.waitForTimeout(1200);
	await shoot(page, 'desk');
});

test('arranging: closer with two fingers, the view stays, and pieces still move', async ({ browser }) => {
	test.setTimeout(120_000);
	const page = await (await browser.newContext({ hasTouch: true, viewport: { width: 400, height: 800 } })).newPage();
	await open(page);
	const panel = await arrange(page);
	const before = await frame(page, 'can');
	const { x, y } = middle(before);
	const cdp = await page.context().newCDPSession(page);
	// The first finger lands on the watering can, but two fingers zoom.
	await pinch(cdp, [[x, y], [x + 40, y]], [[x - 30, y], [x + 70, y]]);
	await page.waitForTimeout(1500);
	const near = await frame(page, 'can');
	expect(wide(near) / wide(before)).toBeGreaterThan(2.2);
	expect(wide(near) / wide(before)).toBeLessThan(2.9);
	expect(Math.hypot(middle(near).x - (x - 30), middle(near).y - y)).toBeLessThan(12); // still under the finger
	await expect(panel.getByRole('button', { name: 'Undo' })).toBeDisabled(); // nothing was moved
	await expect(page.getByRole('combobox', { name: 'Piece' })).toHaveValue('');
	await shoot(page, 'arrange-near');

	// Closer in, a piece still follows the pointer.
	const c = middle(near);
	await drag(page, -45, -15, c);
	await page.waitForTimeout(800);
	const after = middle(await frame(page, 'can'));
	expect(Math.hypot(after.x - c.x + 45, after.y - c.y + 15)).toBeLessThan(15);
	await expect(panel.getByRole('button', { name: 'Undo' })).toBeEnabled();

	// Turned from beside the room, it stays turned.
	await back(page).click();
	await page.waitForTimeout(2200);
	const straight = middle(await frame(page, 'books'));
	await drag(page, 120, 0, { x: 30, y: 90 });
	await page.waitForTimeout(2200);
	const turned = middle(await frame(page, 'books'));
	expect(Math.hypot(turned.x - straight.x, turned.y - straight.y)).toBeGreaterThan(8);
	await page.waitForTimeout(800);
	const later = middle(await frame(page, 'books'));
	expect(Math.hypot(turned.x - later.x, turned.y - later.y)).toBeLessThan(1);
	await expect(back(page)).toBeVisible();
	await page.context().close();
});

test.describe('pictures of the limits', () => {
	test.skip(!process.env.SHOTS, 'only for looking at');
	for (const [name, dx, dy] of [['left', 900, 0], ['right', -900, 0], ['left-low', 900, -700], ['right-high', -900, 700], ['left-high', 900, 700], ['right-low', -900, -700]] as const)
		test(name, async ({ page }) => {
			test.setTimeout(90_000);
			await open(page);
			await arrange(page);
			await page.mouse.move(20, 90);
			await page.mouse.down();
			await page.mouse.move(20 + dx, 90 + dy, { steps: 10 });
			await page.mouse.up();
			await page.waitForTimeout(2500);
			await shoot(page, name);
		});
});
