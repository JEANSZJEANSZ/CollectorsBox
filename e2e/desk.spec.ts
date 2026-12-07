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
