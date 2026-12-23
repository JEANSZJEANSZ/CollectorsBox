import { describe, expect, test } from 'vitest';
import { BACKDROPS, BOX_SETS, COATS, DEFAULT_DECOR, LAMPS, PLANTS, PROPS, WALLS, WEATHERS, WOODS, normalizeDecor, paintUrl } from './decor';

const starters = Object.entries(PROPS).flatMap(([id, p]) => (p.starter ? [id] : []));
const full = { wall: 'sage', wood: 'walnut', boxes: 'harvest', lamp: 'rose', plant: 'none', backdrop: 'sky', weather: 'rain', coat: 'calico', props: ['rug', 'cat'], paint: { back: null, side: null }, layout: {}, scans: {} };

describe('normalizeDecor', () => {
	test('keeps a valid decor', () => {
		expect(normalizeDecor(full)).toEqual(full);
	});

	test.each([[null], [undefined], ['cream'], [7], [[]], [{}]])('%j becomes the default', (raw) => {
		expect(normalizeDecor(raw)).toEqual(DEFAULT_DECOR);
	});

	test('unknown, missing or wrongly typed ids fall back one by one', () => {
		expect(normalizeDecor({ ...full, wall: 'neon', wood: 3, lamp: undefined })).toEqual({
			...full,
			wall: DEFAULT_DECOR.wall,
			wood: DEFAULT_DECOR.wood,
			lamp: DEFAULT_DECOR.lamp
		});
	});

	test('names inherited from Object.prototype are not ids', () => {
		const raw = JSON.parse('{"wall":"toString","wood":"__proto__","boxes":"constructor","props":["valueOf","__proto__"]}');
		expect(normalizeDecor(raw)).toEqual({ ...DEFAULT_DECOR, props: [] });
	});

	test('props are deduplicated and unknown ones dropped', () => {
		expect(normalizeDecor({ props: ['cat', 'dragon', 'rug', 'cat', null, { a: 1 }] }).props).toEqual(['rug', 'cat']);
	});

	test('an empty list stays empty; only a desk never decorated gets the starter extras', () => {
		expect(starters.length).toBeGreaterThan(0);
		expect(normalizeDecor({ ...full, props: [] }).props).toEqual([]);
		expect(normalizeDecor(null).props).toEqual(starters);
		expect(normalizeDecor({ props: 'cat' }).props).toEqual(starters);
	});

	test('extra fields are dropped and the default is never shared', () => {
		expect(normalizeDecor({ ...full, evil: 'x' })).toEqual(full);
		normalizeDecor(null).props.push('cat');
		expect(DEFAULT_DECOR.props).toEqual(starters);
	});
});

describe('the cat', () => {
	test('is ginger until another coat is picked, also in rooms from before there were coats', () => {
		const { coat, ...before } = full;
		expect(coat).toBe('calico');
		expect(normalizeDecor(before).coat).toBe('ginger');
		expect(normalizeDecor({ ...full, coat: 'plaid' }).coat).toBe('ginger');
		for (const id of Object.keys(COATS)) expect(normalizeDecor({ ...full, coat: id }).coat).toBe(id);
	});
});

describe('paint', () => {
	const uuid = '0b8f6a52-3c1d-4e7f-9a2b-5d6c7e8f9a0b';

	test('paint ids must be UUIDs', () => {
		expect(normalizeDecor({ paint: { back: uuid, side: '../x' } }).paint).toEqual({ back: uuid, side: null });
	});

	test.each([[null], ['x'], [[]], [undefined]])('paint of %j is no paint', (paint) => {
		expect(normalizeDecor({ paint }).paint).toEqual({ back: null, side: null });
	});

	test('the address holds the owner and the id', () => {
		expect(paintUrl('ana', uuid)).toBe(`/api/images/u/ana/paint/${uuid}.webp`);
	});
});

describe('catalogue', () => {
	test('the first entry of each list is the default', () => {
		expect(DEFAULT_DECOR).toEqual({
			wall: Object.keys(WALLS)[0],
			wood: Object.keys(WOODS)[0],
			boxes: Object.keys(BOX_SETS)[0],
			lamp: Object.keys(LAMPS)[0],
			plant: Object.keys(PLANTS)[0],
			backdrop: Object.keys(BACKDROPS)[0],
			weather: 'clear',
			coat: 'ginger',
			props: starters,
			paint: { back: null, side: null },
			layout: {},
			scans: {}
		});
	});

	test('every box set has twelve different colours', () => {
		for (const set of Object.values(BOX_SETS)) {
			expect(set.colors).toHaveLength(12);
			expect(new Set(set.colors).size).toBe(12);
			for (const c of set.colors) expect(c).toMatch(/^#[0-9a-f]{6}$/);
		}
	});

	test('labels are short and plain ASCII', () => {
		for (const list of [WALLS, WOODS, BACKDROPS, BOX_SETS, LAMPS, PLANTS, PROPS, WEATHERS, COATS])
			for (const { label } of Object.values(list)) expect(label).toMatch(/^[A-Za-z ]{2,14}$/);
	});
});
