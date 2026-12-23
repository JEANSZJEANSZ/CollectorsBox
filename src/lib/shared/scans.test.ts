import { describe, expect, test } from 'vitest';
import { normalizeDecor } from './decor';
import { addScan, basket, bringBack, fits, pieceIds, pieceOf, PIECE_IDS, places, putAway, removeScan, resetPlaces, settle } from './pieces';
import { cleanName, freeSlot, normalizeScans, SCAN_IDS, type Scan } from './scans';

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const scan = (n: number, more: Partial<Scan> = {}): Scan => ({ id: uuid(n), name: `Thing ${n}`, height: 20, half: 8, ...more });

describe('normalizeScans', () => {
	test('keeps good ones and rounds their size', () => {
		expect(normalizeScans({ 'scan-3': { ...scan(1), height: 20.04, half: 8.26, extra: 1 } })).toEqual({ 'scan-3': scan(1, { height: 20, half: 8.3 }) });
	});
	test('drops what makes no sense', () => {
		for (const raw of [null, 7, 'x', [], { 'scan-0': scan(1) }, { 'scan-13': scan(1) }, { mug: scan(1) }, { 'scan-1': null }]) expect(normalizeScans(raw)).toEqual({});
		for (const bad of [{ id: '../../x' }, { id: uuid(1).toUpperCase().replace(/0/g, 'G') }, { id: 5 }, { height: NaN }, { height: '20' }, { half: Infinity }, { half: undefined }])
			expect(normalizeScans({ 'scan-1': { ...scan(1), ...bad } }), JSON.stringify(bad)).toEqual({});
		expect(normalizeScans(Object.create({ 'scan-1': scan(1) }))).toEqual({});
	});
	test('one file has one place', () => {
		expect(Object.keys(normalizeScans({ 'scan-1': scan(1), 'scan-2': scan(1), 'scan-4': scan(2) }))).toEqual(['scan-1', 'scan-4']);
	});
	test('sizes stay within what the room can hold', () => {
		expect(normalizeScans({ 'scan-1': scan(1, { height: 900, half: 900 }) })['scan-1']).toMatchObject({ height: 120, half: 45 });
		expect(normalizeScans({ 'scan-1': scan(1, { height: -4, half: 0 }) })['scan-1']).toMatchObject({ height: 3, half: 1 });
	});
	test('names are one short line of plain text', () => {
		expect(cleanName('  Big\n\tbear\u202e ')).toBe('Big bear');
		expect(cleanName('x'.repeat(60))).toHaveLength(40);
		expect(cleanName(`${'x'.repeat(39)}\u{1f9f8}`)).toBe('x'.repeat(39));
		expect(normalizeScans({ 'scan-1': { ...scan(1), name: { a: 1 } } })['scan-1']!.name).toBe('My treasure');
	});
});

test('a slot without a scan is nowhere', () => {
	const decor = normalizeDecor({ layout: { 'scan-1': { on: 'floor', a: 0, b: 120, turn: 0 }, 'scan-2': null } });
	expect(decor.layout).toEqual({});
	expect(pieceIds(decor.scans)).toEqual(PIECE_IDS);
	expect(Object.keys(places(decor)).some((id) => id.startsWith('scan'))).toBe(false);
	expect(basket(decor).some((id) => id.startsWith('scan'))).toBe(false);
	expect(pieceOf('scan-1', decor.scans)).toBeNull();
	expect(settle('scan-1', { on: 'floor', a: 0, b: 120, turn: 0 }, places(decor), decor.scans)).toBeNull();
});

test('small things may stand anywhere, bigger ones on the floor', () => {
	const on = (s: Scan) => (['desk', 'table', 'sill', 'floor', 'back', 'beam'] as const).filter((place) => fits('scan-1', place, { 'scan-1': s }));
	expect(on(scan(1, { half: 7 }))).toEqual(['desk', 'table', 'sill', 'floor']);
	expect(on(scan(1, { half: 9 }))).toEqual(['desk', 'table', 'floor']);
	expect(on(scan(1, { half: 14 }))).toEqual(['floor']);
	expect(on(scan(1, { half: 6, height: 100 }))).toEqual(['floor']);
});

describe('in the room', () => {
	test('twelve find a place of their own, a thirteenth does not', () => {
		let decor = normalizeDecor({});
		for (let n = 1; n <= SCAN_IDS.length; n++) {
			const next = addScan(decor, scan(n))!;
			expect(next.id).toBe(`scan-${n}`);
			decor = next.decor;
		}
		expect(freeSlot(decor.scans)).toBeNull();
		expect(addScan(decor, scan(99))).toBeNull();
		const now = places(decor);
		for (const id of SCAN_IDS) if (now[id]) expect([id, settle(id, now[id]!, now, decor.scans)]).toEqual([id, now[id]]);
		expect(SCAN_IDS.filter((id) => now[id]).length).toBeGreaterThan(8);
		expect(normalizeDecor(JSON.parse(JSON.stringify(decor)))).toEqual(decor);
	});
	test('one too big for the space left waits in the basket', () => {
		let decor = normalizeDecor({});
		for (let n = 1; n <= 6; n++) decor = addScan(decor, scan(n, { half: 45, height: 60 }))!.decor;
		expect(basket(decor).some((id) => id.startsWith('scan'))).toBe(true);
		const now = places(decor);
		for (const id of SCAN_IDS) if (now[id]) expect(settle(id, now[id]!, now, decor.scans)).toEqual(now[id]);
	});
	test('goes into the basket, comes out, and starts over like the rest', () => {
		const { decor } = addScan(normalizeDecor({}), scan(1))!;
		const away = putAway(decor, 'scan-1');
		expect(places(away)['scan-1']).toBeNull();
		expect(basket(away)).toContain('scan-1');
		expect(basket(resetPlaces(away))).toContain('scan-1');
		expect(places(bringBack(away, 'scan-1'))['scan-1']).toEqual(places(decor)['scan-1']);
	});
	test('furniture goes round it', () => {
		const { decor } = addScan(normalizeDecor({}), scan(1, { half: 14 }))!;
		const now = places(decor);
		const there = now['scan-1']!;
		const can = settle('can', { ...there }, now, decor.scans)!;
		expect(Math.hypot(can.a - there.a, can.b - there.b)).toBeGreaterThan(20);
	});
	test('it keeps clear of a long piece, whichever way that is turned', () => {
		const { decor } = addScan(normalizeDecor({ props: ['bookshelf', 'kilim'] }), scan(1, { half: 14 }))!;
		for (const turn of [0, 90]) {
			const now = { ...places(decor), bookshelf: { on: 'floor' as const, a: 0, b: 80, turn } };
			const spot = settle('scan-1', { on: 'floor', a: 0, b: 80, turn: 0 }, now, decor.scans)!;
			const [w, d] = turn ? [12, 27.5] : [27.5, 12];
			expect(Math.hypot(Math.max(0, Math.abs(spot.a) - w), Math.max(0, Math.abs(spot.b - 80) - d))).toBeGreaterThan(13.7);
		}
		// A rug is no obstacle.
		const on = { on: 'floor' as const, a: 62, b: 112, turn: 0 };
		expect(settle('scan-1', on, { ...places(decor), can: null, monsterling: null }, decor.scans)).toEqual(on);
	});
	test('deleting leaves nothing behind', () => {
		const { decor } = addScan(normalizeDecor({}), scan(1))!;
		const gone = removeScan(putAway(decor, 'scan-1'), 'scan-1');
		expect(gone.scans).toEqual({});
		expect(gone.layout).not.toHaveProperty('scan-1');
	});
});
