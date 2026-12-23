import { expect, test, type Page } from '@playwright/test';
import { login, paintBackWall } from './helpers';

/** Bare back wall in the whole-room view at 400 x 800, between the tall plant and the bricks. */
const BARE_BACK_WALL = { x: 348, y: 395, width: 8, height: 24 };

/** Waits for the room to be drawn. */
async function roomReady(page: Page) {
	await expect(page.getByRole('button', { name: 'Tap to sit at the desk' })).toBeVisible({ timeout: 30_000 });
	await page.waitForTimeout(1200); // the loading veil fades out
}

/** Average colour of a patch of the page. */
async function colour(page: Page, clip: { x: number; y: number; width: number; height: number }) {
	const shot = (await page.screenshot({ clip })).toString('base64');
	return page.evaluate(async (shot) => {
		const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${shot}`)).blob());
		const g = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
		g.drawImage(bitmap, 0, 0);
		const { data } = g.getImageData(0, 0, bitmap.width, bitmap.height);
		const sum = [0, 0, 0];
		for (let i = 0; i < data.length; i++) if (i % 4 < 3) sum[i % 4] += data[i];
		const [r, g_, b] = sum.map((v) => v / (data.length / 4));
		return { r, g: g_, b };
	}, shot);
}

test('saved paint shows up for its owner and a visiting friend', async ({ browser }) => {
	test.setTimeout(120_000);
	const stamp = Date.now();
	const anaCtx = await browser.newContext();
	const benCtx = await browser.newContext();
	const ana = await anaCtx.newPage();
	const ben = await benCtx.newPage();
	await login(ana, `ana-${stamp}`);
	await login(ben, `ben-${stamp}`);
	const anaId = ((await (await ana.request.get('/api/me')).json()) as { user: { id: string } }).user.id;

	await ana.goto('/friends');
	await ana.waitForLoadState('networkidle'); // wait for hydration before clicking
	await ana.getByRole('button', { name: 'Invite a friend' }).click();
	const link = await ana.getByLabel('Invite link').inputValue();
	await ben.goto(new URL(link).pathname);
	await ben.waitForLoadState('networkidle');
	await ben.getByRole('button', { name: `Add ana-${stamp} as a friend` }).click();
	await ben.waitForURL('**/friends');

	// Unpainted, the wall is cream: redder than it is blue.
	await ana.goto('/?clock=12:00');
	await roomReady(ana);
	const bare = await colour(ana, BARE_BACK_WALL);
	expect(bare.r).toBeGreaterThan(bare.b);

	await paintBackWall(ana, '#2f6fb0');
	const isBlue = async (page: Page) => {
		const { r, g, b } = await colour(page, BARE_BACK_WALL);
		return b > r + 15 && b > g + 15;
	};
	await ana.reload();
	await roomReady(ana);
	await expect.poll(() => isBlue(ana)).toBe(true);

	await ben.goto(`/u/${anaId}?clock=12:00`);
	await roomReady(ben);
	await expect.poll(() => isBlue(ben)).toBe(true);

	await anaCtx.close();
	await benCtx.close();
});

/** Two bare patches of the back wall while it is being painted, at 400 x 800: left and right of the pictures. */
const LEFT = { x: 153, y: 195, width: 10, height: 45 };
const RIGHT = { x: 306, y: 195, width: 7, height: 45 };
type Patch = typeof LEFT;

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const panelOf = (page: Page) => page.getByRole('dialog', { name: 'Decorate your desk' });
const savedPaint = async (page: Page) =>
	((await (await page.request.get('/api/me/decor')).json()) as { decor: { paint: { back: string | null; side: string | null } } }).decor.paint;
const isBlue = async (page: Page, patch: Patch) => {
	const { r, b } = await colour(page, patch);
	return b > r + 15;
};

/** Opens the room and faces the back wall with a blue roller. Without motion, so there are no glides to wait for. */
async function startPainting(page: Page) {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/?clock=12:00');
	await roomReady(page);
	await openPaint(page);
}
async function openPaint(page: Page) {
	await button(page, 'Decorate').click();
	await button(page, 'Paint').click();
	await expect(page.getByTestId('paint-surface')).toBeVisible();
	await page.getByRole('radio', { name: 'Harbour' }).check();
	await page.waitForTimeout(500);
}
/** One stripe down over LEFT, then the roller is moved out of the way. */
async function stripe(page: Page) {
	await page.mouse.move(158, 175);
	await page.mouse.down();
	await page.mouse.move(158, 260, { steps: 8 });
	await page.mouse.up();
	await page.mouse.move(220, 440);
}

test('dragging paints where the pointer went, and undo takes it back', async ({ page }) => {
	await login(page);
	await startPainting(page);
	const right = await colour(page, RIGHT);
	expect(await isBlue(page, LEFT)).toBe(false);
	await stripe(page);
	await expect.poll(() => isBlue(page, LEFT)).toBe(true);
	const after = await colour(page, RIGHT);
	expect(Math.abs(after.r - right.r) + Math.abs(after.g - right.g) + Math.abs(after.b - right.b)).toBeLessThan(6);
	await button(page, 'Undo').click();
	await expect.poll(() => isBlue(page, LEFT)).toBe(false);
});

test('a second finger is ignored', async ({ page }) => {
	await login(page);
	await startPainting(page);
	await page.getByTestId('paint-surface').evaluate((el) => {
		const send = (type: string, pointerId: number, clientX: number, clientY: number) =>
			el.dispatchEvent(new PointerEvent(type, { pointerId, clientX, clientY, pointerType: 'touch', isPrimary: pointerId === 11, bubbles: true }));
		send('pointerdown', 11, 158, 175);
		send('pointermove', 11, 158, 215);
		send('pointerdown', 12, 309, 175);
		send('pointermove', 12, 309, 260);
		send('pointerup', 12, 309, 260);
		send('pointermove', 11, 158, 260);
		send('pointermove', 11, 158, 330); // on, so the roller is clear of the patch
		send('pointerup', 11, 158, 330);
	});
	await expect.poll(() => isBlue(page, LEFT)).toBe(true);
	expect(await isBlue(page, RIGHT)).toBe(false);
	// One stroke, so one undo.
	await button(page, 'Undo').click();
	await expect(button(page, 'Undo')).toBeDisabled();
});

test('paint survives Done and a reload', async ({ page }) => {
	await login(page);
	await startPainting(page);
	await stripe(page);
	await button(page, 'Done').click();
	await expect(panelOf(page)).toBeHidden();
	expect(await savedPaint(page)).toEqual({ back: expect.any(String), side: null });

	await page.reload();
	await roomReady(page);
	await openPaint(page);
	await expect.poll(() => isBlue(page, LEFT)).toBe(true);
});

test('closing with new paint asks first, and throwing it away brings the wall back', async ({ page }) => {
	await login(page);
	await startPainting(page);
	const question = page.getByRole('alertdialog', { name: 'Throw away your new paint?' });

	// Nothing painted: no question.
	await button(page, 'Close without saving').click();
	await expect(panelOf(page)).toBeHidden();

	await openPaint(page);
	await stripe(page);
	await page.keyboard.press('Escape');
	await expect(question).toBeVisible();
	await button(page, 'Keep painting').click();
	await expect(question).toBeHidden();
	await expect.poll(() => isBlue(page, LEFT)).toBe(true);

	await button(page, 'Close without saving').click();
	await button(page, 'Throw away').click();
	await expect(panelOf(page)).toBeHidden();
	expect(await savedPaint(page)).toEqual({ back: null, side: null });
	await openPaint(page);
	expect(await isBlue(page, LEFT)).toBe(false);
});

for (const [what, url] of [
	['upload', '**/api/me/paint'],
	['decor save', '**/api/me/decor']
]) {
	test(`a failed ${what} keeps the paint, and Done works the second time`, async ({ page }) => {
		await login(page);
		await startPainting(page);
		await stripe(page);
		await page.route(url, (r) => r.fulfill({ status: 500, body: '' }), { times: 1 });
		await button(page, 'Done').click();
		await expect(panelOf(page).getByRole('alert')).toHaveText("Couldn't save your desk. Try again in a moment.");
		await expect.poll(() => isBlue(page, LEFT)).toBe(true);
		await button(page, 'Done').click();
		await expect(panelOf(page)).toBeHidden();
		expect((await savedPaint(page)).back).toEqual(expect.any(String));
	});
}

test("paint that can't load can't be painted over", async ({ page }) => {
	await login(page);
	await paintBackWall(page, '#2f6fb0');
	const before = await savedPaint(page);
	const pictures = '**/api/images/**/paint/**';
	await page.route(pictures, (r) => r.fulfill({ status: 500, body: '' }));
	await startPainting(page);
	await expect(panelOf(page).getByRole('alert')).toContainText("Couldn't load your paint.");
	await stripe(page);
	expect(await isBlue(page, LEFT)).toBe(false);
	await button(page, 'Done').click();
	await expect(panelOf(page)).toBeHidden();
	expect(await savedPaint(page)).toEqual(before);

	await page.unroute(pictures);
	await openPaint(page);
	await button(page, 'Try again').click();
	await expect.poll(() => isBlue(page, LEFT)).toBe(true);
});

test('picking a ready-made wall under paint explains itself', async ({ page }) => {
	await login(page);
	await paintBackWall(page, '#2f6fb0');
	await startPainting(page);
	await button(page, 'Back to choices').click();
	const note = page.getByText('Your paint is on top of this.');
	await expect(note).toBeHidden();
	await page.getByRole('radio', { name: 'Sage' }).check();
	await expect(note).toBeVisible();
	await button(page, 'Start fresh').click();
	await expect(note).toBeHidden();
	await button(page, 'Done').click();
	await expect(panelOf(page)).toBeHidden();
	expect(await savedPaint(page)).toEqual({ back: null, side: null });
});

test('the paint tools leave most of a phone screen to the wall', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await login(page);
	await startPainting(page);
	expect((await panelOf(page).boundingBox())!.height).toBeLessThanOrEqual(844 * 0.4);
	const sideways = await panelOf(page).evaluate((el) => Math.max(...[el, ...el.querySelectorAll('*')].map((e) => e.getBoundingClientRect().right)));
	expect(sideways).toBeLessThanOrEqual(390);
});
