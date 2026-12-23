import { WALL_AREAS } from '#lib/paint/wall';
import type { WallSide } from '#lib/shared/decor';

/** Where the camera is: looking at the whole studio, or sitting at the desk. */
export type View = 'room' | 'desk';

export interface Shot {
	target: [number, number, number];
	/** Radians round the room; 0 looks straight at the desk. */
	azimuth: number;
	elevation: number;
	distance: number;
	/** Vertical field of view, degrees. */
	fov: number;
}

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Desk view: fits the whole desk across and everything from the shelf to the drawers down. */
export function deskShot(aspect: number): Shot {
	const tan = Math.tan(rad(42) / 2);
	return { target: [0, 18, -14], azimuth: 0, elevation: rad(48), distance: Math.max(66 / (tan * aspect), 100 / tan), fov: 42 };
}

/** The studio's outer edges, bricks and loose floorboards included. */
export const ROOM_BOUNDS = { min: [-164, -82, -114], max: [134, 193, 150] } as const;

/**
 * Room view: as close as possible with every corner of the studio inside the frame.
 * `tall` is the free part of the screen height, 0 to 1, between the buttons.
 */
export function roomShot(aspect: number, tall = 1): Shot {
	const azimuth = rad(36.5);
	const elevation = rad(25);
	const fov = 30;
	const tanV = Math.tan(rad(fov) / 2);
	const tanH = tanV * aspect * 0.99;
	const { min, max } = ROOM_BOUNDS;
	const target: Shot['target'] = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2 - 4, (min[2] + max[2]) / 2];
	let distance = 0;
	for (const x of [min[0], max[0]])
		for (const y of [min[1], max[1]])
			for (const z of [min[2], max[2]]) {
				if (y === max[1] && x === max[0] && z === max[2]) continue; // open air above the front corner
				const [dx, dy, dz] = [x - target[0], y - target[1], z - target[2]];
				const across = dx * Math.cos(azimuth) - dz * Math.sin(azimuth);
				const back = dx * Math.sin(azimuth) + dz * Math.cos(azimuth);
				const up = dy * Math.cos(elevation) - back * Math.sin(elevation);
				const near = back * Math.cos(elevation) + dy * Math.sin(elevation);
				distance = Math.max(distance, near + Math.abs(across) / tanH, near + Math.abs(up) / (tanV * tall));
			}
	return { target, azimuth, elevation, distance, fov };
}

/**
 * Painting view: straight at one wall, as close as possible with a little room round its edges,
 * so paint can run right up to them. `tall` is the free part of the screen height, as in `roomShot`.
 */
export function wallShot(wall: WallSide, aspect: number, tall = 1): Shot {
	const { axis, from, to, bottom, top, at } = WALL_AREAS[wall];
	const fov = 30;
	const tan = Math.tan(rad(fov) / 2) * 0.95;
	const along = (from + to) / 2;
	const y = (bottom + top) / 2;
	return {
		target: axis === 'x' ? [along, y, at] : [at, y, along],
		azimuth: axis === 'x' ? 0 : Math.PI / 2,
		elevation: 0,
		distance: Math.max((to - from) / 2 / (tan * aspect), (top - bottom) / 2 / (tan * tall)),
		fov
	};
}

/** Part of the way from `a` (k = 0) to `b` (k = 1). Distance blends by ratio, so the glide feels even. */
export function blendShots(a: Shot, b: Shot, k: number): Shot {
	const mix = (x: number, y: number) => x + (y - x) * k;
	return {
		target: [mix(a.target[0], b.target[0]), mix(a.target[1], b.target[1]), mix(a.target[2], b.target[2])],
		azimuth: mix(a.azimuth, b.azimuth),
		elevation: mix(a.elevation, b.elevation),
		distance: a.distance * (b.distance / a.distance) ** k,
		fov: mix(a.fov, b.fov)
	};
}
