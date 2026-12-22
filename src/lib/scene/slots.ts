import type { Vec3 } from '#lib/shared/types';

/** Plank tops: January to June on the top shelf, July to December below. */
export const SHELF_ROW_Y = [50, 22];
export const SHELF_Z = -86;
export const BOX_W = 16;
export const BOX_H = 12;
export const BOX_D = 16;

/** Where the centre of month `i` (0 = January) sits on the shelf. */
export function boxSlot(i: number): Vec3 {
	return [((i % 6) - 2.5) * 18.5, SHELF_ROW_Y[Math.floor(i / 6)] + BOX_H / 2, SHELF_Z];
}

// ---- the save moment: the box hops, the keepsake drops in, sparkles follow ----

/** When the keepsake reaches the inside of the box, and the sparkles start. */
const LANDS_AT = 0.62;
const DROP_FROM = 0.12;
const SPARKLE_SECONDS = 0.55;
export const HOP_SECONDS = 0.9;
export const SAVE_MOMENT_SECONDS = LANDS_AT + SPARKLE_SECONDS;
/** Longest step per frame, so a slow frame (closing the camera, a texture upload) doesn't skip the moment. */
export const MAX_STEP = 0.05;

const HOP_UP = 0.1;
const HOP_DOWN = 0.44;
const HOP_HEIGHT = 4.5;
/** [time, vertical stretch, lid angle] */
const BOX_KEYS: [number, number, number][] = [
	[0, 1, 0],
	[HOP_UP, 0.86, 0],
	[0.27, 1.08, 0.25],
	[HOP_DOWN, 0.96, 0.6],
	[0.51, 0.89, 0.7],
	[LANDS_AT, 1, 0.7],
	[0.7, 0.92, 0.55],
	[0.82, 1.03, 0],
	[HOP_SECONDS, 1, 0]
];

export interface BoxPose {
	/** Height above the resting place, cm. */
	y: number;
	/** Vertical scale; below 1 is squashed. */
	stretch: number;
	/** How far the lid is open, radians. */
	lid: number;
}
export const BOX_AT_REST: BoxPose = { y: 0, stretch: 1, lid: 0 };

export function boxHop(t: number): BoxPose {
	if (t <= 0 || t >= HOP_SECONDS) return { ...BOX_AT_REST };
	const i = BOX_KEYS.findIndex((k) => k[0] > t);
	const [t0, s0, l0] = BOX_KEYS[i - 1];
	const [t1, s1, l1] = BOX_KEYS[i];
	const u = (t - t0) / (t1 - t0);
	const e = u * u * (3 - 2 * u);
	const h = (t - HOP_UP) / (HOP_DOWN - HOP_UP);
	return {
		y: h > 0 && h < 1 ? HOP_HEIGHT * 4 * h * (1 - h) : 0,
		stretch: s0 + (s1 - s0) * e,
		lid: l0 + (l1 - l0) * e
	};
}

/** `k` runs 0..1 along the fall into the box; `scale` pops the keepsake in at the start. */
export function keepsakeDrop(t: number): { k: number; scale: number } {
	const u = Math.min(1, Math.max(0, (t - DROP_FROM) / (LANDS_AT - DROP_FROM)));
	return { k: u * u, scale: Math.min(1, Math.max(0, t / DROP_FROM)) * (1 - 0.35 * u * u) };
}

/** 0..1 through the sparkle burst; 0 before it starts. */
export function sparkleProgress(t: number): number {
	return Math.min(1, Math.max(0, (t - LANDS_AT) / SPARKLE_SECONDS));
}
