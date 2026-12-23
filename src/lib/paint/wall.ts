import type { WallSide } from '#lib/shared/decor';

/** The paintable face of a wall, in the scene's centimetres, and the size of the picture that holds its paint. */
export interface WallArea {
	/** The direction the wall runs in. */
	axis: 'x' | 'z';
	from: number;
	to: number;
	bottom: number;
	top: number;
	/** Where the wall stands on the other horizontal axis. */
	at: number;
	px: { w: number; h: number };
}

const LONG_EDGE = 1024;

function area(axis: 'x' | 'z', from: number, to: number, bottom: number, top: number, at: number): WallArea {
	const scale = LONG_EDGE / Math.max(to - from, top - bottom);
	return { axis, from, to, bottom, top, at, px: { w: Math.round((to - from) * scale), h: Math.round((top - bottom) * scale) } };
}

export const WALL_AREAS: Record<WallSide, WallArea> = {
	back: area('x', -150, 118, -70, 170, -100),
	side: area('z', -100, 136, -70, 170, -150)
};

/** Canvas pixels per centimetre of wall. */
export function pixelsPerCm(wall: WallSide): number {
	const a = WALL_AREAS[wall];
	return a.px.h / (a.top - a.bottom);
}

/** A point on the wall (cm along it, and height) as a point on its picture. The top of the wall is y = 0. */
export function toCanvas(wall: WallSide, along: number, y: number): { x: number; y: number } {
	const a = WALL_AREAS[wall];
	return { x: ((along - a.from) / (a.to - a.from)) * a.px.w, y: ((a.top - y) / (a.top - a.bottom)) * a.px.h };
}

export type RollerId = 'small' | 'medium' | 'large';
export const ROLLERS: { id: RollerId; label: string; cm: number }[] = [
	{ id: 'small', label: 'Small', cm: 8 },
	{ id: 'medium', label: 'Medium', cm: 18 },
	{ id: 'large', label: 'Large', cm: 32 }
];

export const TRAY: { label: string; color: string }[] = [
	{ label: 'Oat', color: '#efe4cf' },
	{ label: 'Butter', color: '#efcf86' },
	{ label: 'Marigold', color: '#dd9f3f' },
	{ label: 'Terracotta', color: '#c9704a' },
	{ label: 'Clay pink', color: '#dfa493' },
	{ label: 'Berry', color: '#9c4a56' },
	{ label: 'Lavender', color: '#b3a3c9' },
	{ label: 'Sky', color: '#9fc3d3' },
	{ label: 'Harbour', color: '#4f7a92' },
	{ label: 'Sage', color: '#a9bb8b' },
	{ label: 'Forest', color: '#4d6b4c' },
	{ label: 'Cocoa', color: '#77543f' }
];

/** What drawing the room needs to know about one wall's paint. */
export interface WallPaintView {
	/** Paint, see-through where the wall is bare. */
	readonly canvas: HTMLCanvasElement;
	/** Smaller; alpha is how wet the paint is. */
	readonly wet: HTMLCanvasElement;
	readonly hasPaint: boolean;
	/** Raised whenever `canvas` changes. */
	readonly version: number;
	/** Raised whenever `wet` changes. */
	readonly wetVersion: number;
}
export interface PaintView {
	readonly walls: Record<WallSide, WallPaintView>;
	/** The wall being painted, or null when nobody is painting. */
	readonly facing: WallSide | null;
}
