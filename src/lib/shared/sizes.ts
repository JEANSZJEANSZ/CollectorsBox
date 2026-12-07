import type { Size } from './types';

export const SIZE_MM: Record<Size, number> = { small: 80, medium: 140, large: 220 };
export const DESK_CAP = 60;

/** Long edge = SIZE_MM[size]; the other edge follows the photo's aspect ratio (min 10 mm). */
export function cardDims(aspect: number, size: Size): { widthMm: number; heightMm: number } {
	const long = SIZE_MM[size];
	if (aspect >= 1) {
		return { widthMm: long, heightMm: Math.max(10, Math.round(long / aspect)) };
	}
	return { widthMm: Math.max(10, Math.round(long * aspect)), heightMm: long };
}
