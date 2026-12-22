import { getContext, setContext } from 'svelte';
import { dev } from '$app/env';
import { Color } from 'three';
import type { Vec3 } from '#lib/shared/types';

/** Everything the scene needs to know about the light at one moment. Colours are #rrggbb. */
export interface Ambience {
	ambientColor: string;
	ambientIntensity: number;
	hemiSky: string;
	hemiGround: string;
	hemiIntensity: number;
	sunColor: string;
	sunIntensity: number;
	sunPos: Vec3;
	/** Point light inside the lamp shade. */
	lampIntensity: number;
	/** 0 to 1, how strongly the shade (and fairy lights) glow. */
	lampGlow: number;
	skyTop: string;
	skyBottom: string;
	/** 0 to 1, visibility of stars in the window. */
	stars: number;
	/** 0 to 1, strength of the soft window light thrown on the wall. */
	wallLight: number;
}

/**
 * The day as keyframes, earliest first; the last one blends into the first across midnight.
 * The sun comes up on the right and sets on the window side (left). At night the same light is a faint moon.
 */
const KEYFRAMES: [hour: number, light: Ambience][] = [
	// night
	[
		4.5,
		{
			ambientColor: '#96a0c8',
			ambientIntensity: 1.5,
			hemiSky: '#8a9ad0',
			hemiGround: '#5a4a50',
			hemiIntensity: 0.6,
			sunColor: '#9db4ee',
			sunIntensity: 0.45,
			sunPos: [30, 130, 80],
			lampIntensity: 2800,
			lampGlow: 0.95,
			skyTop: '#0c1430',
			skyBottom: '#25305c',
			stars: 1,
			wallLight: 0.12
		}
	],
	// dawn
	[
		6.25,
		{
			ambientColor: '#d5bccb',
			ambientIntensity: 1.35,
			hemiSky: '#e3c6d4',
			hemiGround: '#7a5f58',
			hemiIntensity: 0.6,
			sunColor: '#ffb79a',
			sunIntensity: 0.9,
			sunPos: [90, 75, 90],
			lampIntensity: 1100,
			lampGlow: 0.6,
			skyTop: '#6f83b8',
			skyBottom: '#f6b79c',
			stars: 0.1,
			wallLight: 0.2
		}
	],
	// morning
	[
		8.5,
		{
			ambientColor: '#fff0e2',
			ambientIntensity: 1.6,
			hemiSky: '#eaf3ff',
			hemiGround: '#8a6a4d',
			hemiIntensity: 0.65,
			sunColor: '#ffe6c0',
			sunIntensity: 1.9,
			sunPos: [80, 105, 95],
			lampIntensity: 300,
			lampGlow: 0.15,
			skyTop: '#8fc3ea',
			skyBottom: '#fdeccb',
			stars: 0,
			wallLight: 0.45
		}
	],
	// midday
	[
		12.5,
		{
			ambientColor: '#ffe8d6',
			ambientIntensity: 1.7,
			hemiSky: '#ffebdc',
			hemiGround: '#8a6a4d',
			hemiIntensity: 0.65,
			sunColor: '#ffdcb6',
			sunIntensity: 2,
			sunPos: [-40, 145, 90],
			lampIntensity: 260,
			lampGlow: 0.1,
			skyTop: '#7dbdec',
			skyBottom: '#dff1f7',
			stars: 0,
			wallLight: 0.3
		}
	],
	// afternoon
	[
		15.5,
		{
			ambientColor: '#fff0da',
			ambientIntensity: 1.6,
			hemiSky: '#fff3df',
			hemiGround: '#8a6a4d',
			hemiIntensity: 0.6,
			sunColor: '#ffdca6',
			sunIntensity: 2.1,
			sunPos: [-85, 110, 85],
			lampIntensity: 350,
			lampGlow: 0.2,
			skyTop: '#86bce2',
			skyBottom: '#fce3b4',
			stars: 0,
			wallLight: 0.5
		}
	],
	// golden hour
	[
		17.5,
		{
			ambientColor: '#ffd9b4',
			ambientIntensity: 1.3,
			hemiSky: '#ffd6a8',
			hemiGround: '#865a42',
			hemiIntensity: 0.55,
			sunColor: '#ff9f4f',
			sunIntensity: 2.7,
			sunPos: [-120, 65, 70],
			lampIntensity: 800,
			lampGlow: 0.45,
			skyTop: '#e79a6c',
			skyBottom: '#ffd27d',
			stars: 0,
			wallLight: 0.9
		}
	],
	// dusk
	[
		19.25,
		{
			ambientColor: '#c4a8bc',
			ambientIntensity: 1.35,
			hemiSky: '#d2abb8',
			hemiGround: '#6a4c50',
			hemiIntensity: 0.6,
			sunColor: '#f09a8c',
			sunIntensity: 0.8,
			sunPos: [-110, 70, 80],
			lampIntensity: 2200,
			lampGlow: 0.85,
			skyTop: '#3f4684',
			skyBottom: '#ee8f7c',
			stars: 0.2,
			wallLight: 0.2
		}
	],
	// evening
	[
		21.25,
		{
			ambientColor: '#9ca4ca',
			ambientIntensity: 1.5,
			hemiSky: '#929fd2',
			hemiGround: '#5e4b50',
			hemiIntensity: 0.6,
			sunColor: '#a3b6ec',
			sunIntensity: 0.45,
			sunPos: [-60, 120, 80],
			lampIntensity: 3000,
			lampGlow: 1,
			skyTop: '#121b3e',
			skyBottom: '#34396c',
			stars: 0.85,
			wallLight: 0.12
		}
	]
];

const DAY = 24 * 60;
const from = new Color();
const to = new Color();

/** Light for a local time given as minutes since midnight. */
export function ambienceAt(minutesOfDay: number): Ambience {
	const m = ((minutesOfDay % DAY) + DAY) % DAY;
	const last = KEYFRAMES.length - 1;
	let i = KEYFRAMES.findLastIndex(([hour]) => hour * 60 <= m);
	if (i < 0) i = last; // before the first keyframe: still in last night's stretch
	const [startHour, a] = KEYFRAMES[i];
	const [endHour, b] = KEYFRAMES[i === last ? 0 : i + 1];
	const span = (endHour * 60 - startHour * 60 + DAY) % DAY;
	const linear = ((m - startHour * 60 + DAY) % DAY) / span;
	const k = linear * linear * (3 - 2 * linear);

	const num = (x: number, y: number) => x + (y - x) * k;
	// three blends in linear light, so mixes stay clean instead of going muddy.
	const color = (x: string, y: string) => `#${from.set(x).lerp(to.set(y), k).getHexString()}`;
	return {
		ambientColor: color(a.ambientColor, b.ambientColor),
		ambientIntensity: num(a.ambientIntensity, b.ambientIntensity),
		hemiSky: color(a.hemiSky, b.hemiSky),
		hemiGround: color(a.hemiGround, b.hemiGround),
		hemiIntensity: num(a.hemiIntensity, b.hemiIntensity),
		sunColor: color(a.sunColor, b.sunColor),
		sunIntensity: num(a.sunIntensity, b.sunIntensity),
		sunPos: [num(a.sunPos[0], b.sunPos[0]), num(a.sunPos[1], b.sunPos[1]), num(a.sunPos[2], b.sunPos[2])],
		lampIntensity: num(a.lampIntensity, b.lampIntensity),
		lampGlow: num(a.lampGlow, b.lampGlow),
		skyTop: color(a.skyTop, b.skyTop),
		skyBottom: color(a.skyBottom, b.skyBottom),
		stars: num(a.stars, b.stars),
		wallLight: num(a.wallLight, b.wallLight)
	};
}

function minutesNow(): number {
	const d = new Date();
	return d.getHours() * 60 + d.getMinutes();
}

/** In dev, `?clock=19:30` holds the scene at that time. */
function fixedMinutes(): number | null {
	if (!dev || typeof location === 'undefined') return null;
	const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(new URLSearchParams(location.search).get('clock') ?? '');
	return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** Reactive local clock: read `ambience.current` in the scene. Create it while a component initialises. */
export class AmbienceClock {
	minutes = $state(minutesNow());
	current = $derived(ambienceAt(this.minutes));

	constructor() {
		const fixed = fixedMinutes();
		if (fixed !== null) {
			this.minutes = fixed;
			return;
		}
		$effect(() => {
			const refresh = () => (this.minutes = minutesNow());
			const onvisible = () => {
				if (document.visibilityState === 'visible') refresh();
			};
			const timer = setInterval(refresh, 60_000);
			document.addEventListener('visibilitychange', onvisible);
			return () => {
				clearInterval(timer);
				document.removeEventListener('visibilitychange', onvisible);
			};
		});
	}
}

const KEY = Symbol('ambience');
export function provideAmbience(clock: AmbienceClock): AmbienceClock {
	return setContext(KEY, clock);
}
export function useAmbience(): AmbienceClock {
	return getContext<AmbienceClock>(KEY);
}
