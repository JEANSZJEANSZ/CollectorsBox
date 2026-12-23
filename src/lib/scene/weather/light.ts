import { Color } from 'three';
import type { Decor } from '#lib/shared/decor';
import type { Vec3 } from '#lib/shared/types';
import type { Ambience } from '../ambience.svelte.ts';

export type Weather = Decor['weather'];

/** What one kind of weather does to the light. */
interface Air {
	/** 0 to 1, how much of the direct sun (or moon) is lost behind clouds. */
	dim: number;
	/** 0 to 1, how much of the sky's own colour is replaced by the ones below. */
	veil: number;
	/** Top and bottom of the sky by day, and at night. Without a night, the clear night sky stays. */
	day: [top: string, bottom: string];
	night?: [top: string, bottom: string];
	clouds: number;
}

const AIR: Record<Exclude<Weather, 'clear'>, Air> = {
	cloudy: { dim: 0.68, veil: 0.85, day: ['#7f9ab0', '#c9d2d5'], night: ['#1b2340', '#3b4463'], clouds: 0.8 },
	rain: { dim: 0.92, veil: 0.9, day: ['#5d7184', '#93a4ae'], night: ['#131a2d', '#2a3550'], clouds: 0.7 },
	storm: { dim: 1, veil: 0.94, day: ['#3d4a5e', '#77869a'], night: ['#0f1322', '#272e48'], clouds: 0.95 },
	snow: { dim: 0.66, veil: 0.88, day: ['#7f97b3', '#bccbdc'], night: ['#1c2747', '#414f79'], clouds: 0.45 },
	fog: { dim: 0.8, veil: 0.9, day: ['#b3bfc0', '#dcded6'], night: ['#2c3449', '#4f586f'], clouds: 0 },
	petals: { dim: 0.08, veil: 0.6, day: ['#84bde6', '#f6d9e2'], clouds: 0.3 },
	leaves: { dim: 0.14, veil: 0.6, day: ['#86aec8', '#f3dcae'], clouds: 0.35 },
	fireflies: { dim: 0, veil: 0.2, day: ['#7dbdec', '#e6f2d8'], clouds: 0.2 }
};

const from = new Color();
const to = new Color();
const mix = (a: string, b: string, k: number) => `#${from.set(a).lerp(to.set(b), k).getHexString()}`;

/** The same moment under another sky: softer and cooler, never gloomy. Clear weather changes nothing. */
export function weathered(a: Ambience, weather: Weather): Ambience {
	if (weather === 'clear') return a;
	const { dim, veil, day, night, clouds } = AIR[weather];
	const [sunny, golden, dark] = a.bake;
	const nightly = Math.min(1, dark);
	const hidden = night ? veil : veil * (1 - nightly);
	const sky = (i: 0 | 1, own: string) => mix(own, night ? mix(day[i], night[i], nightly) : day[i], hidden);
	const lamplit = (sunny + golden) * 0.72 * dim;
	const bake: Vec3 = [
		// Sunbeams are part of the stored day and golden hour, so under clouds both step back...
		sunny * (1 - 0.78 * dim) + golden * 0.16 * dim,
		golden * (1 - 0.94 * dim),
		// ...for the stored night, which is mostly lamplight. That is what makes a grey day cosy.
		dark * (1 - 0.05 * dim) + lamplit
	];
	return {
		...a,
		ambientColor: mix(a.ambientColor, '#d3dbe2', 0.4 * dim),
		hemiSky: mix(a.hemiSky, '#cfdae4', 0.5 * dim),
		sunColor: mix(a.sunColor, '#c9d6e6', 0.7 * dim),
		sunIntensity: a.sunIntensity * (1 - 0.85 * dim),
		lampIntensity: a.lampIntensity * (1 + 0.1 * dim) + 500 * dim,
		lampGlow: Math.min(1, a.lampGlow + 0.28 * dim),
		skyTop: sky(0, a.skyTop),
		skyBottom: sky(1, a.skyBottom),
		stars: night ? 0 : a.stars,
		wallLight: a.wallLight * (1 - dim),
		clouds,
		lamplit,
		bake
	};
}

/** Seconds in which there is at most one glow of lightning, and how long a glow lasts. */
const SLOT = 15;
const GLOW = 1.8;

/**
 * Lightning far away, `t` seconds into the storm: 0 to 1. A slow swell behind the clouds and never a flash,
 * because flashes can trigger seizures. Glows start at least 9 seconds apart, and now and then one is skipped.
 */
export function lightningAt(t: number): number {
	const slot = Math.floor(t / SLOT);
	const chance = (n: number) => Math.abs(Math.sin(slot * 12.9898 + n * 78.233) * 43758.5453) % 1;
	if (chance(1) < 0.2) return 0;
	const since = t - slot * SLOT - 2 - chance(2) * 6;
	return since <= 0 || since >= GLOW ? 0 : Math.sin((since / GLOW) * Math.PI) ** 2 * (0.6 + 0.4 * chance(3));
}
