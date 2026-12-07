import type { Vec3 } from '#lib/shared/types';

/** World units are centimeters. The desk top is the y = 0 plane. */
export const DESK_W = 120;
export const DESK_D = 70;
export const DESK_HEIGHT = 70;
export const FLOOR_Y = -DESK_HEIGHT;
export const WALL_H = 15;
/** Plane height used for dragging items. */
export const DRAG_Y = 6;
export const OPEN_BOX_POS: Vec3 = [-38, 0, -20];
export const TRASH_POS: Vec3 = [46, FLOOR_Y, 14];
export const PAPER = '#f3ead8';
export const PAPER_EDGE = '#e8dcc3';
export const GRAVITY: Vec3 = [0, -981, 0];

export const MONTH_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export function monthKeys(year: number): string[] {
	return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
}
export function boxLabel(monthKey: string): string {
	const [y, m] = monthKey.split('-').map(Number);
	return `${MONTH_SHORT[m - 1]} ${y}`;
}
