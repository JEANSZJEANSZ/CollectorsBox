import { expect, test, type Page } from '@playwright/test';
import { login, makePng, seedItem } from './helpers';

const SIZES = [
	{ width: 320, height: 568 },
	{ width: 375, height: 667 },
	{ width: 390, height: 844 }
];

/** No horizontal scroll, and every control sits inside the viewport (or inside `within`). */
export async function expectFits(page: Page, within?: string) {
	const res = await page.evaluate((sel) => {
		const vw = document.documentElement.clientWidth;
		const root = sel ? document.querySelector(sel)!.getBoundingClientRect() : null;
		const left = root ? Math.max(0, root.left) : 0;
		const right = root ? Math.min(vw, root.right) : vw;
		const bad: string[] = [];
		for (const el of document.querySelectorAll('button, input, textarea, [role=slider]')) {
			const r = el.getBoundingClientRect();
			if (!r.width || !r.height) continue;
			const cs = getComputedStyle(el);
			if (cs.visibility === 'hidden' || cs.opacity === '0') continue;
			if (r.left < left - 0.5 || r.right > right + 0.5)
				bad.push(`${el.tagName} "${(el.textContent || el.getAttribute('aria-label') || '').trim()}" ${Math.round(r.left)}-${Math.round(r.right)}`);
		}
		return { scroll: document.documentElement.scrollWidth, vw, bad };
	}, within ?? null);
	expect(res.scroll).toBeLessThanOrEqual(res.vw);
	expect(res.bad).toEqual([]);
}

for (const size of SIZES) {
	test.describe(`${size.width}x${size.height}`, () => {
		test.use({ viewport: size, isMobile: true, hasTouch: true });

		test('desk and friends fit', async ({ page }) => {
			await login(page);
			await expect(page.locator('canvas')).toBeVisible();
			await page.waitForTimeout(1500);
			await expectFits(page);
			await page.goto('/friends');
			await expect(page.getByRole('heading').first()).toBeVisible();
			await expectFits(page);
		});

		test('an open box keeps all three bottom buttons on one line', async ({ page }) => {
			await login(page);
			await seedItem(page, { itemDate: '2026-12-06' });
			await page.reload();
			await expect(page.locator('canvas')).toBeVisible();
			await page.getByRole('button', { name: 'Open DEC 2026 box' }).dispatchEvent('click');
			const tops: number[] = [];
			for (const name of ['Put back', 'Snap something', 'Tidy up']) {
				const button = page.getByRole('button', { name });
				await expect(button).toBeVisible();
				const { lines, left, right, middle } = await button.evaluate((el) => {
					const text = document.createRange();
					text.selectNodeContents([...el.childNodes].filter((n) => n.textContent?.trim()).at(-1)!);
					const r = el.getBoundingClientRect();
					const lines = new Set([...text.getClientRects()].filter((x) => x.width > 1).map((x) => Math.round(x.top))).size;
					return { lines, left: r.left, right: r.right, middle: r.top + r.height / 2 };
				});
				expect(lines, `${name} is on one line`).toBe(1);
				expect(left, `${name} clears the left edge`).toBeGreaterThanOrEqual(8);
				expect(right, `${name} clears the right edge`).toBeLessThanOrEqual(size.width - 8);
				tops.push(Math.round(middle));
			}
			expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(1);
			await expect(page.getByRole('button', { name: 'Decorate' })).toBeVisible();
			await expectFits(page);
		});

		test('capture steps fit', async ({ page }) => {
			await login(page);
			await expect(page.locator('canvas')).toBeVisible();
			await page.waitForTimeout(1500);
			await page.getByRole('button', { name: /Snap something/ }).click();
			await page.setInputFiles('[data-testid=capture-gallery-input]', { name: 'a.png', mimeType: 'image/png', buffer: makePng(1200, 900) });
			await expect(page.getByRole('button', { name: 'Looks good' })).toBeVisible();
			await expect(page.getByRole('button', { name: 'Cut out shape' })).toBeVisible();
			await expectFits(page);
			await page.getByRole('button', { name: 'Looks good' }).click();
			await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeVisible();
			await expectFits(page); // blur
			await page.getByRole('button', { name: 'Skip' }).click();
			await expect(page.getByRole('button', { name: /Snap the back too/ })).toBeVisible();
			await expectFits(page); // back
			await page.getByRole('button', { name: 'Skip' }).click();
			await expect(page.getByRole('button', { name: 'Put it in the box' })).toBeVisible();
			await expectFits(page, '.sheet'); // details
			await page.getByRole('button', { name: 'Put it in the box' }).scrollIntoViewIfNeeded();
		});
	});
}
