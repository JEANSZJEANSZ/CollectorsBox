import type { Shot } from './view';

const rad = (deg: number) => (deg * Math.PI) / 180;

/** How far the camera may go from where a view starts. Angles in radians, distances in cm. */
export interface Limits {
	yaw: readonly [number, number];
	pitch: readonly [number, number];
	/** The closest zoom; 1 is the whole view. */
	zoom: number;
	/** How far across and up the middle of the picture may move, when all the way in. */
	across: number;
	up: number;
	/** How deep behind the middle the things to turn around are. */
	deep: number;
}

/**
 * The studio has no outside: past these angles its missing back would show.
 * The desk is closer to its wall, so it turns less.
 */
export const LIMITS = {
	room: { yaw: [rad(-27), rad(41)], pitch: [rad(-15), rad(32)], zoom: 5, across: 190, up: 150, deep: 90 },
	desk: { yaw: [rad(-16), rad(16)], pitch: [rad(-14), rad(14)], zoom: 2.6, across: 60, up: 45, deep: 0 }
} as const satisfies Record<string, Limits>;

/** How far a pull past a limit can stretch. */
export const STRETCH = { angle: rad(4), zoom: 0.16, pan: 22 } as const;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** Inside the limits it follows exactly; past them it gives way less and less. */
export function soft(v: number, lo: number, hi: number, stretch: number): number {
	if (v < lo) return lo - stretch * (1 - Math.exp((v - lo) / stretch));
	if (v > hi) return hi + stretch * (1 - Math.exp((hi - v) / stretch));
	return v;
}

type Vec = readonly [number, number, number];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** The way to the camera, and what is right and up on screen. */
export function axes(azimuth: number, elevation: number): { back: Vec; right: Vec; up: Vec } {
	const [sa, ca, se, ce] = [Math.sin(azimuth), Math.cos(azimuth), Math.sin(elevation), Math.cos(elevation)];
	return { back: [ce * sa, se, ce * ca], right: [ca, 0, -sa], up: [-se * sa, ce, -se * ca] };
}

/** `inv` is 1 / zoom and `a`, `b` are right and up on screen: together they glide in step, so what is under the fingers stays there. */
const KEYS = ['yaw', 'pitch', 'inv', 'a', 'b'] as const;
type State = Record<(typeof KEYS)[number], number>;
const HOME: State = { yaw: 0, pitch: 0, inv: 1, a: 0, b: 0 };

/** Closer to the whole view than this counts as the whole view. */
const NEARLY = 0.92;
/** How quickly the camera follows: right behind a finger, and slowly drifting off when let go. */
const FOLLOW = 26;
const WHEEL = 11;
const DRIFT = 4.2;

/** Looking round: turning, zooming and sliding, on top of the view the camera is in. */
export class Look {
	/** Looking from somewhere else than the view's own spot. */
	away = $state(false);
	/** Where it is on screen right now. */
	readonly at: State = { ...HOME };
	/** Something else has the finger: a piece of furniture. */
	busy = false;

	#limits: Limits = LIMITS.room;
	/** Where the fingers want it, which may be past a limit. */
	#want: State = { ...HOME };
	#speed: State = { yaw: 0, pitch: 0, inv: 0, a: 0, b: 0 };
	#pace = DRIFT;

	set limits(l: Limits) {
		this.#limits = l;
	}
	#allowed(w: State): State {
		const l = this.#limits;
		// Compared by zoom steps, so it stretches the same at both ends.
		const zoom = Math.exp(soft(-Math.log(w.inv), 0, Math.log(l.zoom), STRETCH.zoom));
		const room = Math.max(0, 1 - 1 / zoom);
		return {
			yaw: soft(w.yaw, l.yaw[0], l.yaw[1], STRETCH.angle),
			pitch: soft(w.pitch, l.pitch[0], l.pitch[1], STRETCH.angle),
			inv: 1 / zoom,
			a: soft(w.a, -l.across * room, l.across * room, STRETCH.pan / zoom),
			b: soft(w.b, -l.up * room, l.up * room, STRETCH.pan / zoom)
		};
	}

	/** Turns by a drag of `dx`, `dy` pixels, around what is in the middle of the picture. */
	turn(dx: number, dy: number, shot: Shot, screen: number) {
		const w = this.#want;
		// A swipe right across a phone is about 60 degrees; closer in, it gets finer.
		const rate = (rad(60) / clamp(screen, 320, 700)) * (0.35 + 0.65 * Math.min(1, w.inv));
		const before = this.#allowed(w);
		w.yaw -= dx * rate;
		w.pitch += dy * rate * 0.7;
		const after = this.#allowed(w);
		const old = axes(shot.azimuth + before.yaw, shot.elevation + before.pitch);
		const now = axes(shot.azimuth + after.yaw, shot.elevation + after.pitch);
		const deep = this.#limits.deep * (1 - Math.min(1, before.inv));
		const pivot = [0, 1, 2].map((i) => old.right[i] * before.a + old.up[i] * before.b - old.back[i] * deep) as unknown as Vec;
		w.a += dot(pivot, now.right) - dot(pivot, old.right);
		w.b += dot(pivot, now.up) - dot(pivot, old.up);
		this.#pace = FOLLOW;
	}
	/** Zooms by `by` around a point `x`, `y` pixels right of and above the middle. `cm` is how much a pixel is at zoom 1. */
	zoom(by: number, x: number, y: number, cm: number, wheel = false) {
		const w = this.#want;
		const before = this.#allowed(w).inv;
		w.inv = clamp(w.inv / by, 0.05, 3);
		const gone = before - this.#allowed(w).inv;
		w.a += x * cm * gone;
		w.b += y * cm * gone;
		this.#pace = wheel ? WHEEL : FOLLOW;
	}
	/** Slides the picture along with the fingers. */
	slide(dx: number, dy: number, cm: number) {
		const w = this.#want;
		const { inv } = this.#allowed(w);
		w.a -= dx * cm * inv;
		w.b += dy * cm * inv;
		this.#pace = FOLLOW;
	}
	/** Let go: back within the limits. `home` also takes the whole view back to where it started. */
	release(home: boolean) {
		const l = this.#limits;
		const w = this.#want;
		if (home && w.inv > NEARLY) return this.home();
		w.inv = clamp(w.inv, 1 / l.zoom, 1);
		const room = 1 - w.inv;
		w.yaw = clamp(w.yaw, ...l.yaw);
		w.pitch = clamp(w.pitch, ...l.pitch);
		w.a = clamp(w.a, -l.across * room, l.across * room);
		w.b = clamp(w.b, -l.up * room, l.up * room);
		this.#pace = DRIFT;
		this.away = KEYS.some((k) => Math.abs(w[k] - HOME[k]) > 0.02);
	}
	home() {
		this.#want = { ...HOME };
		this.#pace = DRIFT;
		this.away = false;
	}

	/**
	 * A spring without a bounce: it sets off gently, and fades out as it arrives.
	 * Exact for any `dt`, so a slow phone gets the same curve.
	 */
	step(dt: number, calm = false) {
		const to = this.#allowed(this.#want);
		const w = this.#pace;
		for (const k of KEYS) {
			if (calm) {
				this.at[k] = to[k];
				this.#speed[k] = 0;
				continue;
			}
			const off = this.at[k] - to[k];
			const push = (this.#speed[k] + w * off) * dt;
			const fade = Math.exp(-w * dt);
			this.at[k] = to[k] + (off + push) * fade;
			this.#speed[k] = (this.#speed[k] - w * push) * fade;
		}
	}
}
