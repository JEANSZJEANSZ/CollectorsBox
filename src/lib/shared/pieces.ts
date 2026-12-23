import type { Decor, PropId } from './decor';

/**
 * Everything in the room that can be moved: what it is, where it may go, and how it finds a free spot.
 * Centimetres, as in the scene: the desk top is y = 0, x runs along the back wall, z towards the viewer.
 */

/** What a piece stands on or hangs from. */
export type Surface = 'floor' | 'desk' | 'sill' | 'table' | 'back' | 'side' | 'beam';

export interface Spot {
	on: Surface;
	/** Along x; along z on the window wall; from the middle of the side table. */
	a: number;
	/** Along z; height on a wall; unused on the beam. */
	b: number;
	/** Whole degrees, anticlockwise from above. */
	turn: number;
}

interface Piece {
	label: string;
	kind: 'floor' | 'small' | 'wall' | 'beam';
	home: Spot;
	/** Half of its width where it touches: a circle, or a rectangle on a wall. */
	half: readonly [w: number, h: number];
	/** How high it reaches above what it stands on. */
	tall: number;
	/** The extra it belongs to, which can also be switched off. */
	prop?: PropId;
	/** Lies flat, so other things stand on it. */
	flat?: true;
	/** `half` is half its width and half its depth, and turns with it. */
	oblong?: true;
}

const at = (on: Surface, a: number, b: number): Spot => ({ on, a, b, turn: 0 });
const floor = (label: string, x: number, z: number, r: number, tall: number, more: Partial<Piece> = {}): Piece => ({ label, kind: 'floor', home: at('floor', x, z), half: [r, r], tall, ...more });
const small = (label: string, home: Spot, r: number, tall: number, more: Partial<Piece> = {}): Piece => ({ label, kind: 'small', home, half: [r, r], tall, ...more });
const wall = (label: string, home: Spot, w: number, h: number, prop: PropId): Piece => ({ label, kind: 'wall', home, half: [w / 2, h / 2], tall: 3, prop });
const beam = (label: string, x: number): Piece => ({ label, kind: 'beam', home: at('beam', x, 0), half: [14, 14], tall: 0 });

/** Where each piece starts matches PIECES in art/room/build.py, which models them there. */
const pieces = {
	chair: floor('Rattan chair', -84, 66, 34, 70),
	table: floor('Side table', -32, 104, 16, 36),
	rug: floor('Rug', -52, 74, 62, 0, { prop: 'rug', flat: true }),
	books: floor('Book pile', 6, 110, 14, 13, { prop: 'books' }),
	can: floor('Watering can', 58, 88, 14, 24),
	monstera: floor('Monstera', -112, -62, 20, 135),
	figtree: floor('Fig tree', 92, -66, 16, 180),
	olive: floor('Olive tree', -128, 22, 12, 99),
	blades: floor('Snake plant', 96, -18, 11, 71),
	fern: floor('Fern', -126, 104, 13, 38),
	pothos: floor('Pothos', -76, -76, 12, 51),
	shrub: floor('Leafy bush', 62, -80, 10, 47),
	monsterling: floor('Small monstera', 98, 34, 10, 65),
	'sill-1': small('Leafy pot', at('sill', -139, -44), 6.5, 25),
	'sill-2': small('Olive sprig', at('sill', -139, -20), 5.5, 26),
	'sill-3': small('Little snake plant', at('sill', -139, 30), 6, 26),
	'sill-4': small('Little pothos', at('sill', -139, 56), 7, 27),
	plant: small('Desk plant', at('desk', 54, -25), 6, 30),
	mug: small('Mug of tea', at('desk', 15, -24), 6.4, 8, { prop: 'mug' }),
	candle: small('Candle', at('desk', -6, -26), 4, 8, { prop: 'candle' }),
	readings: small('Books and cup', at('table', 0, 0), 10, 13),
	'picture-1': wall('Sunrise picture', at('back', -18, 100), 28, 36, 'picture'),
	'picture-2': wall('Flower picture', at('back', 14, 94), 22, 28, 'picture'),
	'picture-3': wall('Moon picture', at('back', 44, 101), 24, 24, 'picture'),
	clock: wall('Wall clock', at('side', 112, 122), 21, 21, 'clock'),
	'hanging-1': beam('Long hanging plant', -116),
	'hanging-2': beam('Short hanging plant', -76),
	'hanging-3': beam('Hanging plant', 88),
	// Modelled in art/room/more.py. They start in the basket.
	bookshelf: floor('Bookshelf', 24, -86, 27.5, 77, { prop: 'bookshelf', half: [27.5, 12], oblong: true }),
	records: floor('Record player', -35, -81, 23, 58, { prop: 'records', half: [23, 18], oblong: true }),
	floorlamp: floor('Floor lamp', -128, 66, 10, 146, { prop: 'floorlamp' }),
	guitar: floor('Guitar', -92, 126, 18, 103, { prop: 'guitar' }),
	telescope: floor('Telescope', 98, 64, 18, 97, { prop: 'telescope' }),
	cushion: floor('Floor cushion', -16, 60, 21, 15, { prop: 'cushion' }),
	kilim: floor('Kilim rug', 62, 100, 51, 0, { prop: 'kilim', half: [51, 31.5], oblong: true, flat: true }),
	games: small('Board games', at('floor', 94, 104), 14, 19, { prop: 'games' }),
	teaset: small('Tea set', at('desk', -46, 7), 12, 17, { prop: 'teaset' }),
	globe: small('Globe', at('desk', 51, 6), 8, 25, { prop: 'globe' }),
	terrarium: small('Terrarium', at('sill', -140, 5), 6.5, 20, { prop: 'terrarium' }),
	bunting: wall('Bunting', at('back', 50, 122), 95, 17, 'bunting')
} satisfies Record<string, Piece>;

export type PieceId = keyof typeof pieces;
export const PIECES: Record<PieceId, Piece> = pieces;
export const PIECE_IDS = Object.keys(pieces) as PieceId[];

/** Only what differs from the start: a new spot, or null for a piece in the basket. */
export type Layout = Partial<Record<PieceId, Spot | null>>;
/** Every piece's spot; null for a piece that isn't in the room. */
export type Places = Record<PieceId, Spot | null>;

/** Height of each surface. The beam's plants keep the height they were modelled at. */
export const SURFACE_Y = { floor: -70, desk: 0, sill: -33.3, table: -34, beam: 0 } as const;
const BACK_Z = -100;
const SIDE_X = -150;
const BEAM_Z = -52;

interface Rect {
	a: [number, number];
	b: [number, number];
	/** Only in the way of things taller than this. */
	over?: number;
}
/** How far the middle of the smallest thing may go; each piece keeps its own half width inside. */
const BOUNDS: Record<Surface, Rect> = {
	floor: { a: [-150, 118], b: [-100, 146] },
	desk: { a: [-60, 60], b: [-35, 35] },
	sill: { a: [-148, -132], b: [-58, 71] },
	table: { a: [-17, 17], b: [-17, 17] },
	back: { a: [-150, 118], b: [-59, 148] },
	side: { a: [-100, 136], b: [-59, 148] },
	beam: { a: [-150, 118], b: [0, 0] }
};
const BLOCKED: Record<Surface, Rect[]> = {
	floor: [
		{ a: [-62, 62], b: [-37, 37] }, // the desk
		{ a: [-62, 62], b: [-100, -35], over: 88 } // in front of the month boxes
	],
	desk: [
		{ a: [-50, -26], b: [-32, -8] }, // where a month box opens
		{ a: [-58, -42], b: [21, 31] }, // the streak calendar
		{ a: [24, 44], b: [-36, -16] }, // the lamp
		{ a: [-32, 42], b: [-12, 30] } // where keepsakes are played with
	],
	sill: [],
	table: [],
	back: [
		{ a: [-61, 61], b: [18, 66] }, // the month shelf
		{ a: [-98, -70], b: [38, 78] } // the fern's shelf
	],
	side: [
		{ a: [-82, 94], b: [-70, 158] }, // window and curtains
		{ a: [98, 136], b: [28, 94] } // the little plant shelf
	],
	beam: [{ a: [-62, 62], b: [0, 0] }] // vines would hide the month boxes
};

/** Whether a piece may stand on or hang from a surface at all. */
export function fits(id: PieceId, on: Surface): boolean {
	const { kind, half } = PIECES[id];
	if (kind === 'floor') return on === 'floor';
	if (kind === 'wall') return on === 'back' || on === 'side';
	if (kind === 'beam') return on === 'beam';
	return on === 'floor' || on === 'desk' || on === 'table' || (on === 'sill' && half[0] <= 7);
}

export function siblings(id: PieceId): PieceId[] {
	const { prop } = PIECES[id];
	return prop ? PIECE_IDS.filter((other) => PIECES[other].prop === prop) : [id];
}

/** Whether a piece can be in the room, apart from being in the basket. */
function chosen(decor: Decor, id: PieceId): boolean {
	if (id === 'plant') return decor.plant !== 'none';
	const { prop } = PIECES[id];
	return !prop || decor.props.includes(prop);
}

export function places(decor: Decor): Places {
	const out = {} as Places;
	for (const id of PIECE_IDS) {
		const moved = decor.layout[id];
		out[id] = chosen(decor, id) && moved !== null ? (moved ?? PIECES[id].home) : null;
	}
	// Nothing can stand on a table that isn't there.
	if (!out.table) for (const id of PIECE_IDS) if (out[id]?.on === 'table') out[id] = null;
	return out;
}

/** What can be taken out of the basket. */
export function basket(decor: Decor): PieceId[] {
	const now = places(decor);
	return PIECE_IDS.filter((id) => !now[id] && !(id === 'plant' && decor.plant === 'none'));
}

export interface Pose {
	x: number;
	y: number;
	z: number;
	/** Radians round the upright axis. */
	turn: number;
}
/** Where a spot is in the scene. `table` is where the side table stands now. */
export function pose(spot: Spot, table: Spot | null): Pose {
	const turn = (spot.turn * Math.PI) / 180;
	switch (spot.on) {
		case 'back':
			return { x: spot.a, y: spot.b, z: BACK_Z, turn: 0 };
		case 'side':
			return { x: SIDE_X, y: spot.b, z: spot.a, turn: Math.PI / 2 };
		case 'beam':
			return { x: spot.a, y: SURFACE_Y.beam, z: BEAM_Z, turn };
		case 'table': {
			const t = table ?? PIECES.table.home;
			const q = (t.turn * Math.PI) / 180;
			return { x: t.a + spot.a * Math.cos(q) + spot.b * Math.sin(q), y: SURFACE_Y.table, z: t.b - spot.a * Math.sin(q) + spot.b * Math.cos(q), turn: turn + q };
		}
		default:
			return { x: spot.a, y: SURFACE_Y[spot.on], z: spot.b, turn };
	}
}
/** A point in the scene, seen from the middle of the side table. */
export function onTable(x: number, z: number, table: Spot): { a: number; b: number } {
	const q = (table.turn * Math.PI) / 180;
	const [dx, dz] = [x - table.a, z - table.b];
	return { a: dx * Math.cos(q) - dz * Math.sin(q), b: dx * Math.sin(q) + dz * Math.cos(q) };
}

// ---- finding a free spot ----

/** Spots are rounded to a millimetre, so touching may overlap by about that. */
const SLACK = 0.15;
const clamp = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));

/** Half of the floor a piece takes up, along x and z, the way it is turned. */
function halfOf(id: PieceId, turn: number): readonly [number, number] {
	const { half, oblong } = PIECES[id];
	if (!oblong) return half;
	const q = (turn * Math.PI) / 180;
	const [c, s] = [Math.abs(Math.cos(q)), Math.abs(Math.sin(q))];
	return [half[0] * c + half[1] * s, half[0] * s + half[1] * c];
}
const isRound = (id: PieceId) => PIECES[id].kind !== 'wall' && !PIECES[id].oblong;

interface Obstacle {
	a: number;
	b: number;
	half: readonly [number, number];
	round: boolean;
}

function obstacles(id: PieceId, on: Surface, now: Places): Obstacle[] {
	const me = PIECES[id];
	if (me.flat) return [];
	const rects = BLOCKED[on].filter((r) => r.over === undefined || me.tall > r.over);
	// The taller it is, the further it stands from the front of the desk, or it would hide it from the close view.
	if (on === 'floor' && me.tall > 70) rects.push({ a: [-62, 62], b: [35, 35 + (me.tall - 70) / 1.1] });
	const out: Obstacle[] = rects.map(({ a, b }) => ({ a: (a[0] + a[1]) / 2, b: (b[0] + b[1]) / 2, half: [(a[1] - a[0]) / 2, (b[1] - b[0]) / 2], round: false }));
	for (const other of PIECE_IDS) {
		const spot = now[other];
		if (other === id || !spot || PIECES[other].flat || spot.on !== on) continue;
		out.push({ a: spot.a, b: spot.b, half: halfOf(other, spot.turn), round: isRound(other) });
	}
	return out;
}

/** The shortest push that gets a piece at (a, b) clear of `o`, or null if it already is. */
function push(a: number, b: number, half: readonly [number, number], round: boolean, o: Obstacle, slack: number): [number, number] | null {
	const [da, db] = [a - o.a, b - o.b];
	if (round && o.round) {
		const far = Math.hypot(da, db);
		const need = half[0] + o.half[0];
		if (far >= need - slack) return null;
		return far < 0.01 ? [need, 0] : [(da / far) * (need - far), (db / far) * (need - far)];
	}
	const [w, h] = [o.half[0] + half[0], o.half[1] + half[1]];
	if (Math.abs(da) >= w - SLACK || Math.abs(db) >= h - slack) return null;
	if (round || o.round) {
		// Past a corner the circle only has to clear the corner itself.
		const [circle, box] = round ? [half[0], o.half] : [o.half[0], half];
		const [ca, cb] = [Math.abs(da) - box[0], Math.abs(db) - box[1]];
		if (ca > 0 && cb > 0) {
			const far = Math.hypot(ca, cb);
			if (far >= circle - slack) return null;
			const k = (circle - far) / far;
			return [ca * k * Math.sign(da), cb * k * Math.sign(db)];
		}
	}
	const [pa, pb] = [w - Math.abs(da), h - Math.abs(db)];
	return pa < pb ? [da < 0 ? -pa : pa, 0] : [0, db < 0 ? -pb : pb];
}

/** The free spot nearest to where a piece was wanted, or null when that surface has no room for it. */
export function settle(id: PieceId, wanted: Spot, now: Places): Spot | null {
	const { on } = wanted;
	if (!fits(id, on) || (on === 'table' && !now.table)) return null;
	const { flat, oblong } = PIECES[id];
	const half = halfOf(id, wanted.turn);
	const round = isRound(id);
	const area = BOUNDS[on];
	const [w, h] = on === 'beam' ? [half[0], 0] : flat && !oblong ? [half[0] + 6, 50] : half;
	const inside = (a: number, b: number): [number, number] => {
		if (on === 'table') {
			const reach = Math.max(0, area.a[1] - half[0]);
			const far = Math.hypot(a, b);
			return far > reach + SLACK ? [(a / far) * reach, (b / far) * reach] : [a, b];
		}
		return [clamp(a, area.a[0] + w, area.a[1] - w), clamp(b, area.b[0] + h, area.b[1] - h)];
	};
	const things = obstacles(id, on, now);
	// Found spots are checked more strictly than asked-for ones, so rounding can't make one overlap.
	const pushFrom = (a: number, b: number, o: Obstacle, slack = 0.02) => (on === 'beam' ? along(a, half[0], o, slack) : push(a, b, half, round, o, slack));
	const clear = (a: number, b: number, slack?: number) => things.every((o) => !pushFrom(a, b, o, slack));
	const done = ([a, b]: [number, number]): Spot => ({ on, a: Math.round(a * 10) / 10, b: Math.round(b * 10) / 10, turn: wanted.turn });

	const start = inside(wanted.a, wanted.b);
	if (clear(...start, SLACK)) return done(start);
	let best = null as [number, number] | null;
	let near = Infinity;
	const consider = (p: [number, number]) => {
		const far = Math.hypot(p[0] - start[0], p[1] - start[1]);
		if (far < near && clear(...p)) {
			best = p;
			near = far;
		}
	};
	// Slide clear of what is in the way: the smooth answer while a piece is dragged along something.
	for (const first of things) {
		let p = start;
		for (let i = 0; i < 12; i++) {
			const o = i === 0 && pushFrom(...p, first) ? first : things.find((t) => pushFrom(...p, t));
			if (!o) break;
			const by = pushFrom(...p, o)!;
			p = inside(p[0] + by[0] * 1.001, p[1] + by[1] * 1.001);
		}
		consider(p);
	}
	// Wedged in, or close to the edge: look round in growing circles.
	const reach = Math.max(area.a[1] - area.a[0], area.b[1] - area.b[0]);
	for (let r = 2; r < reach && r < near; r += 2)
		for (let i = 0; i < 32; i++) {
			const q = (i / 32) * Math.PI * 2;
			consider(inside(start[0] + Math.cos(q) * r, start[1] + Math.sin(q) * r));
		}
	return best ? done(best) : null;
}
function along(a: number, half: number, o: Obstacle, slack: number): [number, number] | null {
	const need = half + o.half[0];
	const d = a - o.a;
	return Math.abs(d) >= need - slack ? null : [d < 0 ? -need - d : need - d, 0];
}

// ---- changing the room ----

const same = (x: Spot, y: Spot) => x.on === y.on && x.a === y.a && x.b === y.b && x.turn === y.turn;

export function moveTo(decor: Decor, id: PieceId, spot: Spot): Decor {
	const layout = { ...decor.layout };
	if (same(spot, PIECES[id].home)) delete layout[id];
	else layout[id] = spot;
	return { ...decor, layout };
}

/** Finds room for pieces that have just come back, in case something else has taken their place. */
export function makeRoom(decor: Decor, ids: PieceId[]): Decor {
	let next = decor;
	for (const id of ids) {
		const now = places(next);
		const spot = now[id];
		if (!spot) continue;
		const other: Surface[] = PIECES[id].kind === 'wall' ? ['back', 'side'] : PIECES[id].kind === 'small' ? ['desk', 'sill', 'floor'] : [];
		let free = settle(id, spot, now);
		for (const on of other) if (!free) free = settle(id, { on, a: BOUNDS[on].a[1], b: 0, turn: spot.turn }, now);
		if (free) next = moveTo(next, id, free);
	}
	return next;
}

export function putAway(decor: Decor, id: PieceId): Decor {
	let next = decor;
	if (id === 'table') {
		// What stands on it stays behind, on the floor beside it.
		const now = places(decor);
		const without: Places = { ...now, table: null };
		for (const other of PIECE_IDS) {
			const spot = now[other];
			if (spot?.on !== 'table') continue;
			const p = pose(spot, now.table);
			const landed = settle(other, { on: 'floor', a: p.x, b: p.z, turn: ((Math.round((p.turn * 180) / Math.PI) % 360) + 360) % 360 }, without);
			if (!landed) continue;
			without[other] = landed;
			next = moveTo(next, other, landed);
		}
	}
	const layout: Layout = { ...next.layout, [id]: null };
	const { prop } = PIECES[id];
	const family = siblings(id);
	if (!prop || family.some((other) => layout[other] !== null)) return { ...next, layout };
	// The last one of an extra: the same as switching the extra off.
	for (const other of family) delete layout[other];
	return { ...next, layout, props: next.props.filter((p) => p !== prop) };
}

export function bringBack(decor: Decor, id: PieceId): Decor {
	const layout = { ...decor.layout };
	const { prop } = PIECES[id];
	let { props } = decor;
	if (prop && !props.includes(prop)) {
		props = [...props, prop];
		for (const other of siblings(id)) layout[other] = null;
	}
	if (layout[id] === null) delete layout[id];
	else if (layout[id]?.on === 'table') delete layout[id]; // its table may be gone
	const next = { ...decor, props, layout };
	// The books live on the side table; without one they start on the floor.
	if (!places(next)[id]) return makeRoom({ ...next, layout: { ...layout, [id]: { ...PIECES.table.home } } }, [id]);
	return makeRoom(next, [id]);
}

/** Everything in the room back where it started. What is in the basket stays there. */
export function resetPlaces(decor: Decor): Decor {
	const layout: Layout = {};
	for (const id of PIECE_IDS) if (decor.layout[id] === null) layout[id] = null;
	return { ...decor, layout };
}

/** Turns anything into a layout this catalogue can show. */
export function normalizeLayout(raw: unknown): Layout {
	const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
	const out: Layout = {};
	for (const id of PIECE_IDS) {
		if (!Object.hasOwn(r, id)) continue;
		if (r[id] === null) {
			out[id] = null;
			continue;
		}
		const s = (typeof r[id] === 'object' ? r[id] : {}) as Record<string, unknown>;
		const on = s.on as Surface;
		if (typeof on !== 'string' || !Object.hasOwn(BOUNDS, on) || !fits(id, on)) continue;
		if (![s.a, s.b, s.turn].every((n) => typeof n === 'number' && Number.isFinite(n))) continue;
		const { a, b } = BOUNDS[on];
		const tenth = (n: unknown, [lo, hi]: [number, number]) => Math.round(clamp(n as number, lo, hi) * 10) / 10;
		const spot: Spot = { on, a: tenth(s.a, a), b: tenth(s.b, b), turn: ((Math.round(s.turn as number) % 360) + 360) % 360 };
		if (!same(spot, PIECES[id].home)) out[id] = spot;
	}
	return out;
}
