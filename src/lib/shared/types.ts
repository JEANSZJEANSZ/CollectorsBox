export const TAGS = ['concert', 'movie', 'food', 'nature', 'other'] as const;
export const SIZES = ['small', 'medium', 'large'] as const;
export const KINDS = ['card', 'cutout'] as const;

export type Tag = (typeof TAGS)[number];
export type Size = (typeof SIZES)[number];
export type Kind = (typeof KINDS)[number];
export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];

export interface NewItemMeta {
	id: string;
	itemDate: string;
	kind: Kind;
	title: string | null;
	note: string | null;
	tag: Tag;
	isPrivate: boolean;
	size: Size;
	/** width / height of the front image */
	aspect: number;
	outline: [number, number][] | null;
	capturedAt: number;
	timezone: string;
	hasBack: boolean;
}

export interface ItemDTO {
	id: string;
	itemDate: string;
	monthKey: string;
	kind: Kind;
	title: string | null;
	note: string | null;
	tag: Tag;
	isPrivate: boolean;
	frontUrl: string;
	backUrl: string | null;
	thumbUrl: string;
	outline: [number, number][] | null;
	widthMm: number;
	heightMm: number;
	capturedAt: number;
	location: 'box' | 'desk';
	pos: Vec3 | null;
	rot: Quat | null;
	layoutUpdatedAt: number | null;
	deletedAt: number | null;
}

export interface LayoutUpdate {
	id: string;
	location: 'box' | 'desk';
	pos: Vec3 | null;
	rot: Quat | null;
	layoutUpdatedAt: number;
}
