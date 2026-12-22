/**
 * The decor catalogue: every choice for "make it your own".
 * The first entry of each list is the default. Colours, labels and order are safe to change;
 * a removed id falls back to the default the next time a desk loads.
 */

interface Wall {
	label: string;
	color: string;
	/** Small repeating motif, drawn in `ink` over `color`. */
	pattern?: 'stripes' | 'dots' | 'sprigs';
	ink?: string;
}
interface Wood {
	label: string;
	top: string;
	legs: string;
	shelf: string;
	shelfSide: string;
}
interface BoxSet {
	label: string;
	/** Twelve colours, January to December. */
	colors: readonly string[];
}
interface Lamp {
	label: string;
	shade: string;
	/** Colour the shade glows in when the lamp is on. */
	glow: string;
}
interface Named {
	label: string;
}
interface Prop extends Named {
	/** Where it goes in the room. */
	place: 'floor' | 'wall' | 'shelf' | 'desk';
	/** On a desk nobody has decorated yet. */
	starter?: boolean;
}

const walls = {
	cream: { label: 'Cream', color: '#efe0c8' },
	sage: { label: 'Sage', color: '#c3cda9' },
	butter: { label: 'Butter stripe', color: '#f3e2b3', pattern: 'stripes', ink: '#ecd698' },
	rose: { label: 'Rose dot', color: '#ebc9ba', pattern: 'dots', ink: '#f6e2d6' },
	sprig: { label: 'Sprig', color: '#efe8d6', pattern: 'sprigs', ink: '#a9b98c' },
	dusk: { label: 'Dusk blue', color: '#93a9b8' }
} satisfies Record<string, Wall>;

const woods = {
	oak: { label: 'Oak', top: '#d2a574', legs: '#a47b52', shelf: '#7d5a3e', shelfSide: '#6f4f36' },
	birch: { label: 'Birch', top: '#e6cda4', legs: '#c8a878', shelf: '#c09b6c', shelfSide: '#ad895c' },
	cherry: { label: 'Cherry', top: '#b47c5c', legs: '#87533d', shelf: '#704434', shelfSide: '#633b2d' },
	walnut: { label: 'Walnut', top: '#8d6448', legs: '#654530', shelf: '#573a29', shelfSide: '#4b3123' }
} satisfies Record<string, Wood>;

const boxSets = {
	pastel: {
		label: 'Pastel',
		colors: ['#e8b4a0', '#f0c987', '#c6d89a', '#9fcfc0', '#a7c4e8', '#c4b2e6', '#eaa7c0', '#f2b27d', '#d9c36f', '#a9d1a0', '#8fb8d6', '#e48f84']
	},
	harvest: {
		label: 'Harvest',
		colors: ['#b5533c', '#e3a33b', '#7d8a4a', '#d9784a', '#8c5a6b', '#edc66e', '#4f7268', '#c98a56', '#a13f45', '#b3ab5c', '#e59a72', '#6e5a7e']
	},
	seaside: {
		label: 'Seaside',
		colors: ['#3f7d95', '#f0dcae', '#ef9478', '#8ecdc6', '#5b9ed1', '#f7bfa6', '#2f6277', '#c9e2dc', '#e5b965', '#74b3a4', '#9cc3e6', '#dd6f62']
	},
	garden: {
		label: 'Garden',
		colors: ['#6f9a5a', '#e9a5b4', '#f2d36b', '#9a7fb8', '#b7cf84', '#d8617a', '#f7ead0', '#4d7a5c', '#efa25c', '#b9a5dc', '#8fbfa0', '#b85a86']
	}
} satisfies Record<string, BoxSet>;

const lamps = {
	honey: { label: 'Honey', shade: '#e9b24e', glow: '#ffb050' },
	linen: { label: 'Linen', shade: '#f2e4c9', glow: '#ffc680' },
	rose: { label: 'Rose', shade: '#d98880', glow: '#ff9070' },
	fern: { label: 'Fern', shade: '#7fa074', glow: '#c8b860' }
} satisfies Record<string, Lamp>;

const plants = {
	leafy: { label: 'Leafy' },
	cactus: { label: 'Cactus' },
	tulips: { label: 'Tulips' },
	none: { label: 'No plant' }
} satisfies Record<string, Named>;

const props = {
	mat: { label: 'Desk mat', place: 'desk', starter: true },
	mug: { label: 'Mug of tea', place: 'desk', starter: true },
	candle: { label: 'Candle', place: 'desk', starter: true },
	rug: { label: 'Rug', place: 'floor', starter: true },
	lights: { label: 'Fairy lights', place: 'shelf', starter: true },
	clock: { label: 'Wall clock', place: 'wall' },
	picture: { label: 'Picture', place: 'wall', starter: true },
	books: { label: 'Books', place: 'floor', starter: true },
	cat: { label: 'Sleeping cat', place: 'floor' }
} satisfies Record<string, Prop>;

export const WALLS: Record<keyof typeof walls, Wall> = walls;
export const WOODS: Record<keyof typeof woods, Wood> = woods;
export const BOX_SETS: Record<keyof typeof boxSets, BoxSet> = boxSets;
export const LAMPS: Record<keyof typeof lamps, Lamp> = lamps;
export const PLANTS: Record<keyof typeof plants, Named> = plants;
export const PROPS: Record<keyof typeof props, Prop> = props;

export type PropId = keyof typeof PROPS;

export interface Decor {
	wall: keyof typeof WALLS;
	wood: keyof typeof WOODS;
	boxes: keyof typeof BOX_SETS;
	lamp: keyof typeof LAMPS;
	plant: keyof typeof PLANTS;
	props: PropId[];
}

function pick<K extends string>(list: Record<K, unknown>, id: unknown): K {
	return typeof id === 'string' && Object.hasOwn(list, id) ? (id as K) : (Object.keys(list)[0] as K);
}

/** Turns anything into a decor this catalogue can show. Unknown or missing ids become the default. */
export function normalizeDecor(raw: unknown): Decor {
	const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
	const all = Object.keys(PROPS) as PropId[];
	// An empty list is a choice; no list at all means a desk that was never decorated.
	const chosen: unknown[] = Array.isArray(r.props) ? r.props : all.filter((id) => PROPS[id].starter);
	return {
		wall: pick(WALLS, r.wall),
		wood: pick(WOODS, r.wood),
		boxes: pick(BOX_SETS, r.boxes),
		lamp: pick(LAMPS, r.lamp),
		plant: pick(PLANTS, r.plant),
		props: all.filter((id) => chosen.includes(id)) // catalogue order, no duplicates
	};
}

export const DEFAULT_DECOR: Decor = normalizeDecor(null);
