import { expect, test } from '@playwright/test';
import { login, seedItem } from './helpers';

test('shelf shows the months and opening a box shows Put back', async ({ page }) => {
	await login(page);
	await seedItem(page, { itemDate: '2026-12-06' });
	await seedItem(page, { itemDate: '2026-12-02' });
	await page.reload();
	await expect(page.locator('canvas')).toBeVisible();

	const dec = page.getByRole('button', { name: 'Open DEC 2026 box' });
	await expect(dec).toBeEnabled();
	await expect(dec).not.toHaveAttribute('aria-disabled', 'true');
	await expect(page.getByRole('button', { name: 'Open JAN 2026 box' })).toHaveAttribute('aria-disabled', 'true');

	await expect(page.getByRole('button', { name: 'Put back' })).toHaveCount(0);
	// The list is visually hidden (the real boxes are on the shelf), so dispatch the click.
	await dec.dispatchEvent('click');
	await expect(page.getByRole('button', { name: 'Put back' })).toBeVisible();
});

test('the app opens on the whole room, and a tap goes to the desk and back', async ({ page }) => {
	await login(page);
	const enter = page.getByRole('button', { name: 'Tap to sit at the desk' });
	const home = page.getByRole('button', { name: 'See the whole room' });
	await expect(enter).toBeVisible({ timeout: 30_000 });
	await expect(home).toHaveCount(0);

	// Dragging looks round the room without leaving it.
	const { width, height } = page.viewportSize()!;
	await page.mouse.move(width / 2, height / 2);
	await page.mouse.down();
	await page.mouse.move(width / 2 + 90, height / 2, { steps: 5 });
	await page.mouse.up();
	await expect(enter).toBeVisible();

	await page.mouse.click(width / 2, height / 2);
	await expect(home).toBeVisible();
	await expect(enter).toHaveCount(0);
	await home.click();
	await expect(enter).toBeVisible();
});

test('a room that fails to load says so and offers another try', async ({ page }) => {
	// Only the data itself: the dev server also serves its address as a module, at room.bin?import&url.
	await page.route(/room[^/?]*\.bin$/, (r) => r.abort());
	await login(page);
	await expect(page.getByRole('alert')).toHaveText("The room couldn't load.", { timeout: 30_000 });
	await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
});
