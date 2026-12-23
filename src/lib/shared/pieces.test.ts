import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, test } from 'vitest';
import { DEFAULT_DECOR, normalizeDecor, PROPS, type PropId } from './decor';
import { basket, bringBack, makeRoom, moveTo, normalizeLayout, onTable, PIECES, PIECE_IDS, places, pose, putAway, resetPlaces, settle, SURFACE_Y, type PieceId, type Spot } from './pieces';

const full = normalizeDecor({ props: ['mat', 'mug', 'candle', 'rug', 'lights', 'clock', 'picture', 'books', 'cat'] });
/** Modelled later. They wait in the basket until somebody takes them out. */
const LATER = ['bookshelf', 'records', 'floorlamp', 'guitar', 'telescope', 'cushion', 'kilim', 'games', 'teaset', 'globe', 'terrarium', 'bunting'] satisfies PieceId[] & PropId[];
const everything = normalizeDecor({ props: Object.keys(PROPS) });
const on = (on: Spot['on'], a: number, b: number, turn = 0): Spot => ({ on, a, b, turn });

test('every piece starts where Blender modelled it', () => {
	const d = gunzipSync(readFileSync('src/lib/scene/room/room.bin'));
	const { pieces } = JSON.parse(d.subarray(4, 4 + d.readUInt32LE(0)).toString());
	for (const id of PIECE_IDS) {
		if (id === 'clock') continue; // drawn in code
		const { x, y, z } = pose(PIECES[id].home, PIECES.table.home);
		const [ax, ay, az] = pieces[id === 'plant' ? 'plant-leafy' : id].at;
		expect([id, x, z], id).toEqual([id, ax, az]);
		if (PIECES[id].kind !== 'beam') expect(y, id).toBeCloseTo(ay);
	}
});

test('no piece is in the way of another at the start, also with everything out', () => {
	const now = places(everything);
	for (const id of PIECE_IDS) expect([id, settle(id, now[id]!, now)]).toEqual([id, PIECES[id].home]);
});

describe('later pieces', () => {
	test('stay out of every room that was there before them', () => {
		for (const room of [DEFAULT_DECOR, full, normalizeDecor({ props: ['rug', 'cat'], layout: { can: on('floor', 20, 90) } })]) {
			const now = places(room);
			for (const id of LATER) {
				expect(now[id], id).toBeNull();
				expect(basket(room)).toContain(id);
			}
			expect(Object.keys(room.layout).filter((id) => (LATER as string[]).includes(id))).toEqual([]);
		}
	});
	test('come out at their own spot, and go back in without a trace', () => {
		for (const id of LATER) {
			const out = bringBack(full, id);
			expect(places(out)[id], id).toEqual(PIECES[id].home);
			expect(putAway(out, id)).toEqual(full);
		}
	});
	test('find another spot when theirs is taken, and go home with everything else', () => {
		for (const id of LATER) {
			const { home, kind, flat } = PIECES[id];
			if (flat) continue; // things may stand on it
			const thief = ({ floor: 'can', small: 'mug', wall: 'picture-2', beam: 'can' } as const)[kind];
			const taken = moveTo(full, thief, home);
			const back = bringBack(taken, id);
			const now = places(back);
			expect(now[id], id).not.toEqual(home);
			expect(settle(id, now[id]!, now), id).toEqual(now[id]);
			const reset = resetPlaces(back);
			expect(places(reset)[id]).toEqual(home);
			expect(places(reset)[thief]).toEqual(PIECES[thief].home);
		}
	});
	test('a second rug lies anywhere on the floor, on the first one too, and things stand on it', () => {
		const now = places(everything);
		expect(settle('kilim', on('floor', -52, 74), now)).toEqual(on('floor', -52, 74));
		expect(settle('can', on('floor', 40, 84), { ...now, can: null })).toEqual(on('floor', 40, 84));
		const edge = settle('kilim', on('floor', 900, 900), now)!;
		expect(edge).toEqual(on('floor', 67, 114.5));
		expect(settle('kilim', on('floor', 900, 900, 90), now)).toEqual(on('floor', 86.5, 95, 90));
	});
	test('a long piece takes less depth than width, and the other way round when turned', () => {
		const now = places(full);
		expect(settle('bookshelf', on('floor', 24, -100), now)!.b).toBe(-88);
		expect(settle('bookshelf', on('floor', 0, 110, 90), { ...now, books: null })).toEqual(on('floor', 0, 110, 90));
		expect(settle('bookshelf', on('floor', 0, 146, 90), { ...now, books: null })!.b).toBe(118.5);
	});
});

describe('settle', () => {
	const now = places(full);
	test('leaves a piece exactly where it is put when nothing is there', () => {
		expect(settle('can', on('floor', 36, 122, 40), now)).toEqual(on('floor', 36, 122, 40));
	});
	test('slides round furniture to the nearest free spot', () => {
		const s = settle('can', on('floor', 0, 30), now)!;
		expect(s.b).toBeCloseTo(51, 0);
		expect(s.a).toBeCloseTo(0, 0);
	});
	test('keeps things inside the room', () => {
		expect(settle('table', on('floor', 900, 900), now)).toEqual(on('floor', 102, 130));
	});
	test('keeps tall things out of the close view, low ones may stand there', () => {
		const fig = settle('figtree', on('floor', 0, 110), now)!;
		expect(Math.abs(fig.a)).toBeGreaterThan(62);
		expect(settle('blades', on('floor', 0, 85), now)).toEqual(on('floor', 0, 85));
		const behind = settle('olive', on('floor', 0, -60), now)!;
		expect(Math.abs(behind.a) >= 62 || behind.b > 35).toBe(true);
	});
	test('things stand on a rug', () => {
		expect(settle('shrub', on('floor', -20, 68), now)).toEqual(on('floor', -20, 68));
	});
	test('pictures stay off the shelf and the window', () => {
		expect(settle('picture-3', on('back', 0, 40), now)!.b).not.toBe(40);
		expect(settle('picture-3', on('side', 0, 40), now)!.a).toBeGreaterThan(94);
	});
	test('never gives a spot that something is in, wherever it is wanted', () => {
		const pieces: PieceId[] = ['chair', 'figtree', 'mug', 'picture-1', 'hanging-2', 'readings', 'sill-4', 'bookshelf', 'terrarium', 'bunting'];
		for (const id of pieces)
			for (const surface of ['floor', 'desk', 'sill', 'table', 'back', 'side', 'beam'] as const)
				for (let i = 0; i < 120; i++) {
					const s = settle(id, on(surface, ((i * 53) % 330) - 180, ((i * 97) % 300) - 130), now);
					if (s) expect(settle(id, s, now), `${id} ${JSON.stringify(s)}`).toEqual(s);
				}
	});
	test('big things only go on the floor, and nothing goes on a table that is away', () => {
		expect(settle('chair', on('desk', 0, 0), now)).toBeNull();
		expect(settle('mug', on('table', 0, 0), { ...now, table: null })).toBeNull();
	});
});

test('what stands on the side table moves and turns with it', () => {
	const table = on('floor', 40, 90, 90);
	const p = pose(on('table', 5, 2, 10), table);
	expect(p.y).toBe(SURFACE_Y.table);
	expect(p.turn).toBeCloseTo((100 * Math.PI) / 180);
	const back = onTable(p.x, p.z, table);
	expect(back.a).toBeCloseTo(5);
	expect(back.b).toBeCloseTo(2);
});

describe('basket', () => {
	test('a piece goes in and comes back', () => {
		const away = putAway(full, 'monstera');
		expect(places(away).monstera).toBeNull();
		expect(basket(away)).toEqual(['monstera', ...LATER]);
		expect(bringBack(away, 'monstera')).toEqual(full);
	});
	test('putting away an extra switches it off, and one of several pictures leaves the others', () => {
		expect(putAway(full, 'rug').props).not.toContain('rug');
		const two = putAway(full, 'picture-2');
		expect(two.props).toContain('picture');
		const none = putAway(putAway(two, 'picture-1'), 'picture-3');
		expect(none.props).not.toContain('picture');
		expect(none.layout).toEqual({});
		const one = bringBack(none, 'picture-2');
		expect(basket(one)).toEqual(['picture-1', 'picture-3', ...LATER]);
	});
	test('a piece whose place was taken finds another', () => {
		const moved = moveTo(putAway(full, 'can'), 'table', on('floor', 58, 88));
		const back = bringBack(moved, 'can');
		const now = places(back);
		expect(now.can).not.toBeNull();
		expect(settle('can', now.can!, now)).toEqual(now.can);
	});
	test('putting the table away leaves its books on the floor', () => {
		const next = putAway(full, 'table');
		expect(places(next).readings?.on).toBe('floor');
		const both = putAway(next, 'readings');
		expect(places(bringBack(both, 'readings')).readings?.on).toBe('floor');
		expect(places(bringBack(bringBack(both, 'table'), 'readings')).readings).toEqual(PIECES.readings.home);
	});
	test('an extra switched on again makes room for itself', () => {
		const off = { ...full, props: full.props.filter((p) => p !== 'books') };
		const taken = moveTo(off, 'table', on('floor', 6, 110));
		const back = makeRoom({ ...taken, props: full.props }, ['books']);
		expect(places(back).books).not.toEqual(PIECES.books.home);
	});
});

test('putting everything back leaves the basket alone', () => {
	const mixed = putAway(moveTo(full, 'chair', on('floor', 60, 90, 45)), 'fern');
	expect(resetPlaces(mixed).layout).toEqual({ fern: null });
});

test('normalizeLayout keeps what makes sense and drops the rest', () => {
	expect(
		normalizeLayout({
			chair: on('floor', 60.04, 90, -45),
			fern: null,
			mug: on('beam', 0, 0),
			candle: { on: 'floor', a: NaN, b: 0, turn: 0 },
			table: PIECES.table.home,
			sofa: on('floor', 0, 0),
			books: on('floor', 9e9, 0),
			olive: 'x'
		})
	).toEqual({ chair: on('floor', 60, 90, 315), fern: null, books: on('floor', 118, 0) });
	expect(normalizeLayout('nonsense')).toEqual({});
	expect(DEFAULT_DECOR.layout).toEqual({});
});
