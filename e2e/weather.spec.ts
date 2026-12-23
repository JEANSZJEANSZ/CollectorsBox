import { expect, test, type Page } from '@playwright/test';
import { login } from './helpers';

const weather = async (page: Page) => (await (await page.request.get('/api/me/decor')).json()).decor.weather;
const openWeather = async (page: Page) => {
	await expect(page.locator('canvas')).toBeVisible();
	await page.getByRole('button', { name: 'Decorate', exact: true }).click();
	const panel = page.getByRole('dialog', { name: 'Decorate your desk' });
	await panel.getByRole('tab', { name: 'Weather' }).click();
	return panel;
};

/** Average colour of a small patch of sky in the window, in the whole-room view at 400x800. */
async function sky(page: Page): Promise<[number, number, number]> {
	await page.getByText('Tap to sit at the desk').waitFor(); // the room is drawn
	await page.waitForTimeout(1500);
	const shot = (await page.screenshot({ clip: { x: 92, y: 255, width: 45, height: 90 } })).toString('base64');
	return page.evaluate(async (data) => {
		const img = new Image();
		img.src = `data:image/png;base64,${data}`;
		await img.decode();
		const canvas = document.createElement('canvas');
		canvas.width = canvas.height = 1;
		const g = canvas.getContext('2d')!;
		g.imageSmoothingQuality = 'high';
		g.drawImage(img, 0, 0, 1, 1);
		return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3) as [number, number, number];
	}, shot);
}

test('chosen weather shows at once, is saved with Done and is still there after a reload', async ({ page }) => {
	const problems: string[] = [];
	page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
	page.on('pageerror', (e) => problems.push(e.message));
	await login(page);
	let panel = await openWeather(page);
	await expect(panel.getByRole('radio')).toHaveCount(9);
	await expect(panel.getByRole('radio', { name: 'Clear' })).toBeChecked();
	for (const name of ['Cloudy', 'Rain', 'Snow', 'Fog', 'Petals', 'Autumn leaves', 'Fireflies', 'Storm']) {
		await panel.getByRole('radio', { name }).check();
		await page.waitForTimeout(700); // long enough to be drawn
	}
	await panel.getByRole('button', { name: 'Done' }).click();
	await expect(panel).toBeHidden();
	expect(await weather(page)).toBe('storm');

	await page.reload();
	panel = await openWeather(page);
	await expect(panel.getByRole('radio', { name: 'Storm' })).toBeChecked();
	expect(problems).toEqual([]);
});

test('closing without saving brings the old weather back', async ({ page }) => {
	await login(page);
	const panel = await openWeather(page);
	await panel.getByRole('radio', { name: 'Snow' }).check();
	await panel.getByRole('button', { name: 'Close without saving' }).click();
	expect(await weather(page)).toBe('clear');
});

test('a storm makes the window grey by day', async ({ page }) => {
	await login(page);
	await page.goto('/?clock=10:30');
	const [r, , b] = await sky(page);
	const { decor } = await (await page.request.get('/api/me/decor')).json();
	await page.request.put('/api/me/decor', { data: { ...decor, weather: 'storm' }, headers: { origin: new URL(page.url()).origin } });
	await page.reload();
	const [r2, , b2] = await sky(page);
	expect(r2 + b2).toBeLessThan(r + b - 40);
});

test('the sound button switches on and off, and the choice stays on this device', async ({ page }) => {
	await login(page);
	await expect(page.locator('canvas')).toBeVisible();
	const button = page.getByRole('button', { name: 'Sound', exact: true });
	const slider = page.getByRole('slider', { name: 'Volume' });
	await expect(button).toHaveAttribute('aria-pressed', 'false');
	await expect(slider).toBeHidden();
	await page.waitForLoadState('networkidle');

	await button.click();
	await expect(button).toHaveAttribute('aria-pressed', 'true');
	await slider.fill('0.3');
	const box = (await slider.boundingBox())!;
	expect(box.x).toBeGreaterThan(0);
	expect(box.x + box.width).toBeLessThanOrEqual(400);

	await page.reload();
	await page.waitForLoadState('networkidle');
	await expect(button).toHaveAttribute('aria-pressed', 'true');
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cb-sound')!))).toEqual({ on: true, volume: 0.3 });

	// The first tap only starts what was already on; the next one switches it off.
	await button.click();
	await expect(button).toHaveAttribute('aria-pressed', 'true');
	await button.click();
	await expect(button).toHaveAttribute('aria-pressed', 'false');
	await expect(slider).toBeHidden();
});

test("a friend sees the owner's weather and has the sound button", async ({ browser }) => {
	const stamp = Date.now();
	const [annCtx, bobCtx] = [await browser.newContext(), await browser.newContext()];
	const [ann, bob] = [await annCtx.newPage(), await bobCtx.newPage()];
	await login(ann, `ann-${stamp}`);
	await login(bob, `bob-${stamp}`);
	const annId = ((await (await ann.request.get('/api/me')).json()) as { user: { id: string } }).user.id;
	const panel = await openWeather(ann);
	await panel.getByRole('radio', { name: 'Storm' }).check();
	await panel.getByRole('button', { name: 'Done' }).click();
	await expect(panel).toBeHidden();

	await ann.goto('/friends');
	await ann.waitForLoadState('networkidle');
	await ann.getByRole('button', { name: 'Invite a friend' }).click();
	const link = await ann.getByLabel('Invite link').inputValue();
	await bob.goto(new URL(link).pathname);
	await bob.waitForLoadState('networkidle');
	await bob.getByRole('button', { name: `Add ann-${stamp} as a friend` }).click();
	await bob.waitForURL('**/friends');

	await bob.goto('/?clock=10:30');
	const own = await sky(bob);
	await bob.goto(`/u/${annId}?clock=10:30`);
	const theirs = await sky(bob);
	expect(theirs[0] + theirs[2]).toBeLessThan(own[0] + own[2] - 40);
	const button = bob.getByRole('button', { name: 'Sound', exact: true });
	await button.click();
	await expect(button).toHaveAttribute('aria-pressed', 'true');

	await annCtx.close();
	await bobCtx.close();
});

test('a tap brings the volume back while the sound plays, and the next one stops it', async ({ page }) => {
	await login(page);
	await expect(page.getByRole('button', { name: 'Tap to sit at the desk' })).toBeVisible({ timeout: 30_000 }); // the page answers taps by then
	const button = page.getByRole('button', { name: 'Sound', exact: true });
	const volume = page.getByRole('slider', { name: 'Volume' });
	await button.click();
	await expect(volume).toBeVisible();
	await page.mouse.click(200, 5); // anywhere else puts the slider away
	await expect(volume).toBeHidden();
	await button.dispatchEvent('click'); // as a finger does it, without hovering first
	await expect(volume).toBeVisible();
	await expect(button).toHaveAttribute('aria-pressed', 'true');
	await button.dispatchEvent('click');
	await expect(button).toHaveAttribute('aria-pressed', 'false');
});
