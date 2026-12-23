import { normalizeLayout, type Layout } from './pieces';
import { normalizeScans, UUID, type Scans } from './scans';

/**
 * The decor catalogue: every choice for "make it your own".
 * The first entry of each list is the default. Colours, labels and order are safe to change;
 * a removed id falls back to the default the next time a desk loads.
 */

interface Wall {
	label: string;
	color: string;
	/** The wall with the window. */
	side: string;
	/** Small repeating motif, drawn in `ink` over `color`. */
	pattern?: 'stripes' | 'dots' | 'sprigs';
	ink?: string;
}
interface Wood {
	label: string;
	color: string;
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
interface Backdrop {
	label: string;
	/** The colour round the room, by day and at night. */
	day: string;
	night: string;
}
interface Named {
	label: string;
}
interface Prop extends Named {
	/** Where it goes in the room. */
	place: 'floor' | 'wall' | 'desk';
	/** On a desk nobody has decorated yet. */
	starter?: boolean;
}

const walls = {
	cream: { label: 'Cream', color: '#efe4cf', side: '#c4cda8' },
	sage: { label: 'Sage', color: '#c3cda9', side: '#efe4cf' },
	butter: { label: 'Butter stripe', color: '#f3e2b3', side: '#e6c3a0', pattern: 'stripes', ink: '#ecd698' },
	rose: { label: 'Rose dot', color: '#ebc9ba', side: '#d9a794', pattern: 'dots', ink: '#f6e2d6' },
	sprig: { label: 'Sprig', color: '#efe8d6', side: '#b3c19d', pattern: 'sprigs', ink: '#a9b98c' },
	dusk: { label: 'Dusk blue', color: '#93a9b8', side: '#e4d9c4' }
} satisfies Record<string, Wall>;

const woods = {
	oak: { label: 'Oak', color: '#d9b07c' },
	birch: { label: 'Birch', color: '#ecd6b0' },
	cherry: { label: 'Cherry', color: '#b87a58' },
	walnut: { label: 'Walnut', color: '#916749' }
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
	linen: { label: 'Linen', shade: '#f3dfb8', glow: '#ffc680' },
	honey: { label: 'Honey', shade: '#e9b24e', glow: '#ffb050' },
	rose: { label: 'Rose', shade: '#d98880', glow: '#ff9070' },
	fern: { label: 'Fern', shade: '#7fa074', glow: '#d9b878' }
} satisfies Record<string, Lamp>;

const backdrops = {
	coral: { label: 'Coral', day: '#e2a08c', night: '#3a365c' },
	bubblegum: { label: 'Bubblegum', day: '#e59cc4', night: '#4a2c58' },
	lilac: { label: 'Lilac', day: '#c8b5de', night: '#3a3162' },
	sky: { label: 'Sky', day: '#a6cde0', night: '#243a5c' },
	meadow: { label: 'Meadow', day: '#b5cb9b', night: '#28423c' },
	butter: { label: 'Butter', day: '#f1d08c', night: '#4b3a4a' },
	cream: { label: 'Cream', day: '#efe0c8', night: '#403a4e' },
	cocoa: { label: 'Cocoa', day: '#9a705c', night: '#34262a' }
} satisfies Record<string, Backdrop>;

/** What it is like outside the window. Chosen, not measured. */
const weathers = {
	clear: { label: 'Clear' },
	cloudy: { label: 'Cloudy' },
	rain: { label: 'Rain' },
	storm: { label: 'Storm' },
	snow: { label: 'Snow' },
	fog: { label: 'Fog' },
	petals: { label: 'Petals' },
	leaves: { label: 'Autumn leaves' },
	fireflies: { label: 'Fireflies' }
} satisfies Record<string, Named>;

/** The sleeping cat's fur. */
const coats = {
	ginger: { label: 'Ginger' },
	grey: { label: 'Grey' },
	black: { label: 'Black' },
	white: { label: 'White' },
	calico: { label: 'Calico' }
} satisfies Record<string, Named>;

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
	lights: { label: 'Fairy lights', place: 'wall', starter: true },
	clock: { label: 'Wall clock', place: 'wall' },
	picture: { label: 'Pictures', place: 'wall', starter: true },
	books: { label: 'Books', place: 'floor', starter: true },
	cat: { label: 'Sleeping cat', place: 'floor', starter: true },
	bookshelf: { label: 'Bookshelf', place: 'floor' },
	records: { label: 'Record player', place: 'floor' },
	floorlamp: { label: 'Floor lamp', place: 'floor' },
	guitar: { label: 'Guitar', place: 'floor' },
	telescope: { label: 'Telescope', place: 'floor' },
	cushion: { label: 'Floor cushion', place: 'floor' },
	kilim: { label: 'Kilim rug', place: 'floor' },
	games: { label: 'Board games', place: 'floor' },
	teaset: { label: 'Tea set', place: 'desk' },
	globe: { label: 'Globe', place: 'desk' },
	terrarium: { label: 'Terrarium', place: 'desk' },
	bunting: { label: 'Bunting', place: 'wall' }
} satisfies Record<string, Prop>;

export const WALLS: Record<keyof typeof walls, Wall> = walls;
export const WOODS: Record<keyof typeof woods, Wood> = woods;
export const BOX_SETS: Record<keyof typeof boxSets, BoxSet> = boxSets;
export const LAMPS: Record<keyof typeof lamps, Lamp> = lamps;
export const BACKDROPS: Record<keyof typeof backdrops, Backdrop> = backdrops;
export const PLANTS: Record<keyof typeof plants, Named> = plants;
export const WEATHERS: Record<keyof typeof weathers, Named> = weathers;
export const COATS: Record<keyof typeof coats, Named> = coats;
export const PROPS: Record<keyof typeof props, Prop> = props;

export type PropId = keyof typeof PROPS;

/** The two walls that can be painted: the one behind the desk, and the one with the window. */
export type WallSide = 'back' | 'side';

export interface Decor {
	wall: keyof typeof WALLS;
	wood: keyof typeof WOODS;
	boxes: keyof typeof BOX_SETS;
	lamp: keyof typeof LAMPS;
	plant: keyof typeof PLANTS;
	backdrop: keyof typeof BACKDROPS;
	weather: keyof typeof WEATHERS;
	coat: keyof typeof COATS;
	props: PropId[];
	/** The id of each wall's saved paint, or null for a wall without any. */
	paint: Record<WallSide, string | null>;
	/** Where things have been moved to. */
	layout: Layout;
	/** Real things that were scanned. */
	scans: Scans;
}

function pick<K extends string>(list: Record<K, unknown>, id: unknown): K {
	return typeof id === 'string' && Object.hasOwn(list, id) ? (id as K) : (Object.keys(list)[0] as K);
}

const paintId = (id: unknown) => (typeof id === 'string' && UUID.test(id) ? id : null);

export function paintUrl(ownerId: string, id: string): string {
	return `/api/images/u/${ownerId}/paint/${id}.webp`;
}

/** Turns anything into a decor this catalogue can show. Unknown or missing ids become the default. */
export function normalizeDecor(raw: unknown): Decor {
	const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
	const all = Object.keys(PROPS) as PropId[];
	// An empty list is a choice; no list at all means a desk that was never decorated.
	const chosen: unknown[] = Array.isArray(r.props) ? r.props : all.filter((id) => PROPS[id].starter);
	const paint = (typeof r.paint === 'object' && r.paint !== null ? r.paint : {}) as Record<string, unknown>;
	const scans = normalizeScans(r.scans);
	return {
		wall: pick(WALLS, r.wall),
		wood: pick(WOODS, r.wood),
		boxes: pick(BOX_SETS, r.boxes),
		lamp: pick(LAMPS, r.lamp),
		plant: pick(PLANTS, r.plant),
		backdrop: pick(BACKDROPS, r.backdrop),
		weather: pick(WEATHERS, r.weather),
		coat: pick(COATS, r.coat),
		props: all.filter((id) => chosen.includes(id)), // catalogue order, no duplicates
		paint: { back: paintId(paint.back), side: paintId(paint.side) },
		layout: normalizeLayout(r.layout, scans),
		scans
	};
}

export const DEFAULT_DECOR: Decor = normalizeDecor(null);
