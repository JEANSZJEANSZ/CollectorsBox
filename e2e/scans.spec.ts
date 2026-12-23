import { expect, test, type Page } from '@playwright/test';
import { packGlb, plushGlb, type PlushOptions } from '../tests/plush';
import { login } from './helpers';

const file = (buffer: Buffer, name = 'my_old-bear.glb') => ({ name, mimeType: 'application/octet-stream', buffer });
const decorOf = async (page: Page) => (await (await page.request.get('/api/me/decor')).json()).decor;
const studio = (page: Page) => page.getByRole('dialog', { name: 'Add something real' });
const piece = (page: Page) => page.getByRole('combobox', { name: 'Piece' });
const sceneReady = (page: Page) => expect(page.getByRole('button', { name: 'Tap to sit at the desk' })).toBeVisible({ timeout: 30_000 });
/** The pieces that stand in the room, as the arranging tools see them. */
const standing = (page: Page) => page.evaluate(() => Object.keys((window as unknown as { __cbPieces: () => object }).__cbPieces()));

async function arrange(page: Page) {
	await sceneReady(page);
	await page.getByRole('button', { name: 'Decorate', exact: true }).click();
	const panel = page.getByRole('dialog', { name: 'Decorate your desk' });
	await panel.getByRole('button', { name: 'Arrange the room' }).click();
	return panel;
}
/** From an open file to a cut out bear, ready to be named. */
async function cutOut(page: Page, options: PlushOptions) {
	const screen = studio(page);
	await screen.locator('input[type=file]').setInputFiles(file(plushGlb(options)));
	await expect(screen.getByRole('button', { name: 'It stands well' })).toBeVisible({ timeout: 30_000 });
	if (options.lying) await screen.getByRole('button', { name: 'Tip forward' }).click();
	await screen.getByRole('button', { name: 'It stands well' }).click();
	await screen.getByRole('slider', { name: 'Sink it' }).fill('0.05');
	await screen.getByRole('slider', { name: 'Smaller plate' }).fill('0.5');
	await screen.getByRole('button', { name: 'Cut it out' }).click();
	await expect(screen.getByRole('button', { name: 'Put it in the room' })).toBeVisible({ timeout: 45_000 });
	return screen;
}

test('something real comes in, stays, and a friend sees it', async ({ browser }) => {
	test.setTimeout(180_000);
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
	const visit = async () => {
		await ben.goto(`/u/${user.id}?clock=12:00`);
		await sceneReady(ben);
		await ben.waitForTimeout(2500);
		return ben.screenshot({ clip: { x: 0, y: 150, width: 400, height: 450 } });
	};
	const empty = await visit();

	await ana.goto('/');
	const panel = await arrange(ana);
	await panel.getByRole('button', { name: 'Add something real' }).click();
	const screen = await cutOut(ana, { triangles: 200_000, lying: true });
	await expect(screen.getByLabel('Name')).toHaveValue('my old bear');
	await screen.getByLabel('Name').fill('Biscuit');
	await screen.getByLabel('Height, cm').fill('60');
	await screen.getByRole('button', { name: 'Put it in the room' }).click();
	await expect(screen).toBeHidden();
	await expect(piece(ana)).toHaveValue('scan-1');
	await expect.poll(() => standing(ana)).toContain('scan-1');
	await expect.poll(() => decorOf(ana).then((d) => d.scans)).toEqual({}); // nothing is sent before Done

	await piece(ana).blur();
	await ana.keyboard.press('ArrowLeft');
	await ana.keyboard.press(']');
	const sent = ana.waitForRequest((r) => r.url().endsWith('/api/me/scans'));
	await panel.getByRole('button', { name: 'Done' }).click();
	expect((await sent).postDataBuffer()!.length).toBeLessThan(1024 * 1024);
	await expect(panel).toBeHidden();
	const { scans, layout } = await decorOf(ana);
	expect(scans['scan-1']).toMatchObject({ name: 'Biscuit', height: 60 });
	expect(scans['scan-1'].half).toBeGreaterThan(18);
	expect(scans['scan-1'].half).toBeLessThan(32);
	expect(layout['scan-1']).toMatchObject({ on: 'floor', turn: 345 });

	const got = ana.waitForResponse((r) => r.url().includes(`/scan/${scans['scan-1'].id}.glb`));
	await ana.reload();
	expect((await got).status()).toBe(200);
	await arrange(ana);
	await expect.poll(() => standing(ana)).toContain('scan-1');
	await piece(ana).selectOption('Biscuit');

	expect((await visit()).equals(empty)).toBe(false);
	// Signed in or not, nobody else can have the file.
	const eve = await (await browser.newContext()).newPage();
	await login(eve, `eve-${stamp}`);
	expect((await eve.request.get(`/api/images/u/${user.id}/scan/${scans['scan-1'].id}.glb`)).status()).toBe(404);
	// Rooms left open keep drawing, and slow down every test after this one.
	for (const page of [ana, ben, eve]) await page.context().close();
});

test('rename, delete, undo, and changing your mind', async ({ page }) => {
	test.setTimeout(120_000);
	await login(page);
	await sceneReady(page);
	await page.getByRole('button', { name: 'Decorate', exact: true }).click();
	const panel = page.getByRole('dialog', { name: 'Decorate your desk' });
	await panel.getByRole('tab', { name: 'Extras' }).click();
	await panel.getByRole('button', { name: 'Add something real' }).click();
	const screen = await cutOut(page, { triangles: 12_000 });
	await screen.getByRole('button', { name: 'Put it in the room' }).click();
	await expect(piece(page)).toHaveValue('scan-1');

	await panel.getByRole('button', { name: 'Rename' }).click();
	await expect(panel.getByLabel('New name')).toBeFocused();
	await panel.getByLabel('New name').fill('Honey');
	await page.keyboard.press('Enter');
	await expect(piece(page).getByRole('option', { name: 'Honey' })).toBeAttached();
	await panel.getByRole('button', { name: 'Done' }).click();
	await expect(panel).toBeHidden();
	const { id } = (await decorOf(page)).scans['scan-1'];
	const { user } = (await (await page.request.get('/api/me')).json()) as { user: { id: string } };
	const url = `/api/images/u/${user.id}/scan/${id}.glb`;
	expect((await page.request.get(url)).status()).toBe(200);

	await arrange(page);
	await piece(page).selectOption('Honey');
	await panel.getByRole('button', { name: 'Delete', exact: true }).click();
	await expect(panel.getByText('Delete Honey for good?')).toBeVisible();
	await panel.getByRole('button', { name: 'Keep it' }).click();
	expect(await standing(page)).toContain('scan-1');
	await panel.getByRole('button', { name: 'Delete', exact: true }).click();
	await panel.getByRole('button', { name: 'Delete', exact: true }).click();
	await expect.poll(() => standing(page)).not.toContain('scan-1');
	await panel.getByRole('button', { name: 'Undo' }).click();
	await expect.poll(() => standing(page)).toContain('scan-1');
	await piece(page).selectOption('Honey');
	await panel.getByRole('button', { name: 'Delete', exact: true }).click();
	await panel.getByRole('button', { name: 'Delete', exact: true }).click();
	await panel.getByRole('button', { name: 'Done' }).click();
	await expect(panel).toBeHidden();
	expect((await decorOf(page)).scans).toEqual({});
	expect((await page.request.get(url)).status()).toBe(404);
});

test('files that cannot come in are answered kindly, and fetch nothing', async ({ page }) => {
	test.setTimeout(120_000);
	await login(page);
	const panel = await arrange(page);
	await panel.getByRole('button', { name: 'Add something real' }).click();
	const outside: string[] = [];
	page.on('request', (r) => void (r.url().includes('evil') && outside.push(r.url())));
	const input = studio(page).locator('input[type=file]');
	const small = { triangles: 1000 };
	const cases: [string, Buffer, RegExp][] = [
		['photo.jpg', Buffer.from('not a model, but long enough to look at'), /isn't a GLB file/],
		['bear.ply', Buffer.from('ply\nformat binary_little_endian 1.0\n'), /This is a splat/],
		['bear.spz', Buffer.from([0x1f, 0x8b, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), /This is a splat/],
		['cut.glb', plushGlb(small).subarray(0, 5000), /damaged or incomplete/],
		['empty.glb', packGlb({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [] }] }), /no surface in this file/],
		['outside.glb', plushGlb({ ...small, tamper: (j) => (j.images = [{ uri: 'https://evil.example/skin.png' }]) }), /in other files/],
		['ktx.glb', plushGlb({ ...small, tamper: (j) => ((j.extensionsUsed = ['KHR_texture_basisu']), (j.textures = [{ extensions: { KHR_texture_basisu: { source: 0 } } }])) }), /without texture compression/]
	];
	for (const [name, buffer, words] of cases) {
		await input.setInputFiles(file(buffer, name));
		await expect(studio(page).getByRole('alert'), name).toContainText(words);
		await studio(page).getByRole('button', { name: 'Dismiss' }).click();
	}
	expect(outside).toEqual([]);

	// Changing one's mind while a file is opening.
	await input.setInputFiles(file(plushGlb({ triangles: 4000 })));
	await page.keyboard.press('Escape');
	await page.waitForTimeout(1500);
	await expect(studio(page).getByText('Bring in something real')).toBeVisible();
	await studio(page).getByRole('button', { name: 'Not now' }).click();
	await expect(studio(page)).toBeHidden();
	await expect(panel).toBeVisible();
	expect(await standing(page)).not.toContain('scan-1');
});

test('a scan that will not load leaves the room as it is', async ({ page }) => {
	await login(page);
	await page.evaluate(async () => {
		// The smallest file the server takes; there is no model in it.
		const text = JSON.stringify({ asset: { version: '2.0' } }).padEnd(28);
		const bytes = new Uint8Array(20 + text.length);
		const view = new DataView(bytes.buffer);
		[0x46546c67, 2, bytes.length, text.length, 0x4e4f534a].forEach((n, i) => view.setUint32(i * 4, n, true));
		bytes.set(new TextEncoder().encode(text), 20);
		const { id } = await (await fetch('/api/me/scans', { method: 'POST', body: bytes })).json();
		const { decor } = await (await fetch('/api/me/decor')).json();
		const res = await fetch('/api/me/decor', { method: 'PUT', body: JSON.stringify({ ...decor, scans: { 'scan-1': { id, name: 'Ghost', height: 30, half: 12 } } }) });
		if (!res.ok) throw new Error(`decor ${res.status}`);
	});
	await page.reload();
	const panel = await arrange(page);
	await expect.poll(() => standing(page)).toEqual(expect.arrayContaining(['chair', 'scan-1'])); // a parcel stands in for it
	await piece(page).selectOption('Ghost');
	await expect(panel.getByRole('button', { name: 'Delete', exact: true })).toBeVisible();
});

test('a scan lives together with the new furniture, the kilim and the weather', async ({ page }) => {
	test.setTimeout(120_000);
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await login(page);
	await sceneReady(page);
	await page.evaluate(async () => {
		const { decor } = await (await fetch('/api/me/decor')).json();
		const props = ['mat', 'mug', 'candle', 'rug', 'lights', 'picture', 'cat', 'bookshelf', 'records', 'floorlamp', 'guitar', 'cushion', 'kilim', 'teaset', 'globe', 'terrarium', 'bunting'];
		await fetch('/api/me/decor', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...decor, props, weather: 'rain', coat: 'calico' }) });
	});
	await page.reload();
	const panel = await arrange(page);
	await panel.getByRole('button', { name: 'Add something real' }).click();
	const screen = await cutOut(page, { triangles: 12_000 });
	await screen.getByLabel('Name').fill('Biscuit');
	await screen.getByRole('button', { name: 'Put it in the room' }).click();
	await expect(piece(page)).toHaveValue('scan-1');
	await expect.poll(() => standing(page)).toContain('scan-1');
	await page.waitForTimeout(1500);
	if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/together-arrange.png` });

	await page.getByRole('button', { name: 'Put away' }).click();
	const out = panel.getByRole('button', { name: 'Take out Biscuit' });
	await out.scrollIntoViewIfNeeded();
	if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/together-basket.png` });
	await out.click();
	await panel.getByRole('button', { name: 'Done' }).click();
	await expect(panel).toBeHidden();
	await page.reload();
	await sceneReady(page);
	const decor = await decorOf(page);
	expect(decor).toMatchObject({ weather: 'rain', coat: 'calico', scans: { 'scan-1': { name: 'Biscuit' } } });
	expect(decor.props).toContain('kilim');
	await page.waitForTimeout(1500);
	if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/together-room.png` });
	await page.getByRole('button', { name: 'Decorate', exact: true }).click();
	await panel.getByRole('tab', { name: 'Extras' }).click();
	if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/together-extras.png` });
	expect(errors).toEqual([]);
});
