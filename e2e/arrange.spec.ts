import { expect, test, type Page } from '@playwright/test';
import { login } from './helpers';

type Frame = { left: number; top: number; right: number; bottom: number };
const layout = async (page: Page) => (await (await page.request.get('/api/me/decor')).json()).decor.layout;

async function arrange(page: Page) {
	await expect(page.getByRole('button', { name: 'Tap to sit at the desk' })).toBeVisible({ timeout: 30_000 });
	await page.getByRole('button', { name: 'Decorate', exact: true }).click();
	const panel = page.getByRole('dialog', { name: 'Decorate your desk' });
	await panel.getByRole('button', { name: 'Arrange the room' }).click();
	await expect(page.getByTestId('arrange-surface')).toBeVisible();
	await page.waitForTimeout(2000); // the camera glides
	return panel;
}
const frame = (page: Page, id: string) => page.evaluate((id) => (window as unknown as { __cbPieces: () => Record<string, Frame> }).__cbPieces()[id], id);
async function drag(page: Page, id: string, dx: number, dy: number) {
	const f = await frame(page, id);
	const [x, y] = [(f.left + f.right) / 2, (f.top + f.bottom) / 2];
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + dx, y + dy, { steps: 8 });
	await page.mouse.up();
}
const piece = (page: Page) => page.getByRole('combobox', { name: 'Piece' });

test('furniture stays where it is dragged and turned, after Done and a reload', async ({ page }) => {
	await login(page);
	const panel = await arrange(page);
	await drag(page, 'can', -60, -10);
	await expect(piece(page)).toHaveValue('can');
	await page.getByRole('button', { name: 'Turn left' }).click();
	await panel.getByRole('button', { name: 'Done' }).click();
	await expect(panel).toBeHidden();

	const saved = await layout(page);
	expect(Object.keys(saved)).toEqual(['can']);
	expect(saved.can).toMatchObject({ on: 'floor', turn: 15 });
	expect(saved.can.a).toBeLessThan(50);

	await page.reload();
	await arrange(page);
	const now = await frame(page, 'can');
	expect((now.left + now.right) / 2).toBeLessThan(page.viewportSize()!.width / 2 + 60);
	expect(await layout(page)).toEqual(saved);
});

test('things go into the basket and come out again, and undo steps back', async ({ page }) => {
	await login(page);
	const panel = await arrange(page);
	await piece(page).selectOption('Monstera');
	await page.getByRole('button', { name: 'Put away' }).click();
	await expect(panel.getByRole('button', { name: 'Take out Monstera' })).toBeVisible();
	expect(await frame(page, 'monstera')).toBeUndefined();
	await panel.getByRole('button', { name: 'Undo' }).click();
	await expect(panel.getByRole('button', { name: 'Take out Monstera' })).toBeHidden();
	expect(await frame(page, 'monstera')).toBeDefined();

	await panel.getByRole('button', { name: 'Take out Wall clock' }).click();
	await expect(piece(page)).toHaveValue('clock');
	await expect(page.getByRole('button', { name: 'Turn left' })).toBeHidden(); // a clock hangs straight
	await panel.getByRole('button', { name: 'Done' }).click();
	await expect(panel).toBeHidden();
	expect((await (await page.request.get('/api/me/decor')).json()).decor.props).toContain('clock');
});

test('everything can be done without dragging', async ({ page }) => {
	await login(page);
	const panel = await arrange(page);
	await piece(page).selectOption('Mug of tea');
	await panel.getByRole('combobox', { name: 'Place on' }).selectOption({ label: 'On: windowsill' });
	await piece(page).selectOption('Fern');
	await piece(page).blur();
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press(']');
	await panel.getByRole('button', { name: 'Done' }).click();
	await expect(panel).toBeHidden();
	expect(await layout(page)).toMatchObject({ mug: { on: 'sill' }, fern: { on: 'floor', a: -121, b: 104, turn: 345 } });
});

test('closing asks before throwing an arrangement away', async ({ page }) => {
	await login(page);
	const panel = await arrange(page);
	await drag(page, 'can', -50, 0);
	await panel.getByRole('button', { name: 'Close without saving' }).click();
	await expect(panel.getByText('Throw away your new arrangement?')).toBeVisible();
	await panel.getByRole('button', { name: 'Keep arranging' }).click();
	await expect(panel.getByRole('button', { name: 'Undo' })).toBeEnabled();
	await panel.getByRole('button', { name: 'Close without saving' }).click();
	await panel.getByRole('button', { name: 'Throw away' }).click();
	await expect(panel).toBeHidden();
	expect(await layout(page)).toEqual({});
});

test('a finger can drag too, and boxes under it stay shut', async ({ browser }) => {
	const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
	const page = await context.newPage();
	await login(page);
	await arrange(page);
	const f = await frame(page, 'can');
	const [x, y] = [(f.left + f.right) / 2, (f.top + f.bottom) / 2];
	const cdp = await context.newCDPSession(page);
	const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
	await touch('touchStart', [{ x, y }]);
	for (let i = 1; i <= 6; i++) await touch('touchMove', [{ x: x - i * 8, y }]);
	await touch('touchEnd', []);
	await expect(piece(page)).toHaveValue('can');
	await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled();
	await expect(page.getByRole('button', { name: 'Put back', exact: true })).toBeHidden();
	await context.close();
});

test('a friend sees the arrangement but cannot change it', async ({ browser }) => {
	test.setTimeout(120_000);
	const stamp = Date.now();
	const ana = await (await browser.newContext()).newPage();
	const ben = await (await browser.newContext()).newPage();
	await login(ana, `ana-${stamp}`);
	await login(ben, `ben-${stamp}`);
	const { user } = (await (await ana.request.get('/api/me')).json()) as { user: { id: string } };
	await ana.goto('/friends');
	await ana.waitForLoadState('networkidle'); // wait for hydration before clicking
	await ana.getByRole('button', { name: 'Invite a friend' }).click();
	const link = await ana.getByLabel('Invite link').inputValue();
	await ben.goto(new URL(link).pathname);
	await ben.waitForLoadState('networkidle');
	await ben.getByRole('button', { name: `Add ana-${stamp} as a friend` }).click();
	await ben.waitForURL('**/friends');

	// Without its plants and pictures Ana's room looks clearly different to Ben.
	const visit = async () => {
		await ben.goto(`/u/${user.id}?clock=12:00`);
		await expect(ben.getByRole('button', { name: 'Tap to sit at the desk' })).toBeVisible({ timeout: 30_000 });
		await ben.waitForTimeout(1000);
		return ben.screenshot({ clip: { x: 0, y: 150, width: 400, height: 450 } });
	};
	const before = await visit();
	await ana.evaluate(async () => {
		const { decor } = await (await fetch('/api/me/decor')).json();
		const layout = { monstera: null, figtree: null, chair: { on: 'floor', a: 84, b: 90, turn: 200 } };
		await fetch('/api/me/decor', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...decor, layout }) });
	});
	const after = await visit();
	expect(await differing(ben, before, after)).toBeGreaterThan(0.04);
	await expect(ben.getByRole('button', { name: 'Decorate', exact: true })).toBeHidden();
	await ana.context().close();
	await ben.context().close();
});

/** The share of pixels that clearly differ between two pictures. */
function differing(page: Page, a: Buffer, b: Buffer) {
	return page.evaluate(async (pictures) => {
		const [p, q] = await Promise.all(
			pictures.map(async (data) => {
				const img = new Image();
				img.src = `data:image/png;base64,${data}`;
				await img.decode();
				const canvas = document.createElement('canvas');
				canvas.width = img.width;
				canvas.height = img.height;
				const g = canvas.getContext('2d')!;
				g.drawImage(img, 0, 0);
				return g.getImageData(0, 0, img.width, img.height).data;
			})
		);
		let n = 0;
		for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 60) n++;
		return n / (p.length / 4);
	}, [a.toString('base64'), b.toString('base64')]);
}
