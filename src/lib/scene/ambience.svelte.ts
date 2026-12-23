import { getContext, setContext } from 'svelte';
import { Tween } from 'svelte/motion';
import { dev } from '$app/env';
import { Color } from 'three';
import type { Vec3 } from '#lib/shared/types';
import { weathered, type Weather } from './weather/light';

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
	/** 0 to 1, how much a low sun warms the sky in the window. */
	wallLight: number;
	/** 0 to 1, how much of the sky in the window is covered by clouds. */
	clouds: number;
	/** How much of the stored night light below is there for a grey day, not because it is late. */
	lamplit: number;
	/** How much of the room's stored day, golden hour and night light to use. */
	bake: Vec3;
}

/**
 * The day as keyframes, earliest first; the last one blends into the first across midnight.
 * The room only has a window on the left, so the sun always shines from there. At night the same light is a faint moon.
 */
const KEYFRAMES: [hour: number, light: Ambience][] = [
	// night
	[
		4.5,
		{
			ambientColor: '#c4b0ac',
			ambientIntensity: 1.5,
			hemiSky: '#cdb4a8',
			hemiGround: '#5a4a50',
			hemiIntensity: 0.6,
			sunColor: '#9db4ee',
			sunIntensity: 0.45,
			sunPos: [-60, 125, 60],
			lampIntensity: 2800,
			lampGlow: 0.95,
			skyTop: '#0c1430',
			skyBottom: '#25305c',
			stars: 1,
			wallLight: 0.12,
			clouds: 0,
			lamplit: 0,
			bake: [0, 0, 1]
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
			sunPos: [-115, 80, 55],
			lampIntensity: 1100,
			lampGlow: 0.6,
			skyTop: '#6f83b8',
			skyBottom: '#f6b79c',
			stars: 0.1,
			wallLight: 0.2,
			clouds: 0,
			lamplit: 0,
			bake: [0.3, 0.2, 0.5]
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
			sunPos: [-115, 110, 50],
			lampIntensity: 300,
			lampGlow: 0.15,
			skyTop: '#8fc3ea',
			skyBottom: '#fdeccb',
			stars: 0,
			wallLight: 0.45,
			clouds: 0,
			lamplit: 0,
			bake: [0.85, 0.12, 0]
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
			sunPos: [-80, 145, 50],
			lampIntensity: 260,
			lampGlow: 0.1,
			skyTop: '#7dbdec',
			skyBottom: '#dff1f7',
			stars: 0,
			wallLight: 0.3,
			clouds: 0,
			lamplit: 0,
			bake: [1.05, 0, 0]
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
			sunPos: [-105, 115, 45],
			lampIntensity: 350,
			lampGlow: 0.2,
			skyTop: '#86bce2',
			skyBottom: '#fce3b4',
			stars: 0,
			wallLight: 0.5,
			clouds: 0,
			lamplit: 0,
			bake: [0.9, 0.15, 0]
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
			sunPos: [-135, 65, 40],
			lampIntensity: 800,
			lampGlow: 0.45,
			skyTop: '#e79a6c',
			skyBottom: '#ffd27d',
			stars: 0,
			wallLight: 0.9,
			clouds: 0,
			lamplit: 0,
			bake: [0, 1, 0]
		}
	],
	// dusk
	[
		19.25,
		{
			ambientColor: '#d3b0ac',
			ambientIntensity: 1.35,
			hemiSky: '#dcb4a6',
			hemiGround: '#6a4c50',
			hemiIntensity: 0.6,
			sunColor: '#f09a8c',
			sunIntensity: 0.8,
			sunPos: [-115, 75, 55],
			lampIntensity: 2200,
			lampGlow: 0.85,
			skyTop: '#3f4684',
			skyBottom: '#ee8f7c',
			stars: 0.2,
			wallLight: 0.2,
			clouds: 0,
			lamplit: 0,
			bake: [0.04, 0.24, 0.72]
		}
	],
	// evening
	[
		21.25,
		{
			ambientColor: '#cbb4aa',
			ambientIntensity: 1.5,
			hemiSky: '#d6baa6',
			hemiGround: '#5e4b50',
			hemiIntensity: 0.6,
			sunColor: '#a3b6ec',
			sunIntensity: 0.45,
			sunPos: [-70, 120, 60],
			lampIntensity: 3000,
			lampGlow: 1,
			skyTop: '#121b3e',
			skyBottom: '#34396c',
			stars: 0.85,
			wallLight: 0.12,
			clouds: 0,
			lamplit: 0,
			bake: [0, 0, 1]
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

	return mixAmbience(a, b, k);
}

/** Part of the way from the light `a` (k = 0) to the light `b` (k = 1). */
export function mixAmbience(a: Ambience, b: Ambience, k: number): Ambience {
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
		wallLight: num(a.wallLight, b.wallLight),
		clouds: num(a.clouds, b.clouds),
		lamplit: num(a.lamplit, b.lamplit),
		bake: [num(a.bake[0], b.bake[0]), num(a.bake[1], b.bake[1]), num(a.bake[2], b.bake[2])]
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
	#weather = $state<Weather>('clear');
	/** The light just before the weather changed, and how far it has faded into the new light. */
	#before: Ambience | null = null;
	#fade = new Tween(1, { duration: 1000 });
	/** The light on a clear day; the weather is not in it. */
	clear = $derived(ambienceAt(this.minutes));
	#settled = $derived(weathered(this.clear, this.#weather));
	current = $derived(this.#fade.current < 1 && this.#before ? mixAmbience(this.#before, this.#settled, this.#fade.current) : this.#settled);
	/** 0 to 1, a distant glow of lightning right now. */
	lightning = $state(0);

	constructor(weather: Weather = 'clear') {
		this.#weather = weather;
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

	/** Changes the weather; the light takes about a second to follow, from wherever it is now. */
	setWeather(weather: Weather) {
		if (weather === this.#weather) return;
		this.#before = this.current;
		void this.#fade.set(0, { duration: 0 });
		void this.#fade.set(1);
		this.#weather = weather;
	}
}

const KEY = Symbol('ambience');
export function provideAmbience(clock: AmbienceClock): AmbienceClock {
	return setContext(KEY, clock);
}
export function useAmbience(): AmbienceClock {
	return getContext<AmbienceClock>(KEY);
}
