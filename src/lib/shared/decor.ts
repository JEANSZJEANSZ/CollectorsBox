/** The decor catalogue: every choice for "make it your own". The first entry of each list is the default. */

export const WALLS = {
	cream: { label: 'Cream', color: '#efe0c8' }
} as const;

export const WOODS = {
	oak: { label: 'Oak', top: '#d2a574', legs: '#a47b52', shelf: '#7d5a3e', shelfSide: '#6f4f36' }
} as const;

/** Twelve colours, January to December. */
export const BOX_SETS = {
	pastel: {
		label: 'Pastel',
		colors: ['#e8b4a0', '#f0c987', '#c6d89a', '#9fcfc0', '#a7c4e8', '#c4b2e6', '#eaa7c0', '#f2b27d', '#d9c36f', '#a9d1a0', '#8fb8d6', '#e48f84']
	}
} as const;

export const LAMPS = {
	honey: { label: 'Honey', shade: '#e9b24e' }
} as const;

export const PLANTS = {
	leafy: { label: 'Leafy' }
} as const;

export const PROPS = {} as const satisfies Record<string, { label: string }>;

export interface Decor {
	wall: keyof typeof WALLS;
	wood: keyof typeof WOODS;
	boxes: keyof typeof BOX_SETS;
	lamp: keyof typeof LAMPS;
	plant: keyof typeof PLANTS;
	props: (keyof typeof PROPS)[];
}

export const DEFAULT_DECOR: Decor = { wall: 'cream', wood: 'oak', boxes: 'pastel', lamp: 'honey', plant: 'leafy', props: [] };
