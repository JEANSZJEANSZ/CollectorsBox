import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import * as THREE from 'three';
import { AmbienceClock, ambienceAt, type Ambience } from './ambience.svelte.ts';
import { weathered } from './weather/light';

const DAY = 1440;
const all = Array.from({ length: DAY }, (_, m) => ambienceAt(m));
const at = (h: number, m = 0) => ambienceAt(h * 60 + m);

const COLORS = ['ambientColor', 'hemiSky', 'hemiGround', 'sunColor', 'skyTop', 'skyBottom'] as const;
/** Largest allowed value, and largest allowed change between neighbouring minutes. */
const NUMBERS = {
	ambientIntensity: [3, 0.05],
	hemiIntensity: [3, 0.05],
	sunIntensity: [4, 0.08],
	lampIntensity: [6000, 80],
	lampGlow: [1, 0.03],
	stars: [1, 0.03]
} as const;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (hex: string) => {
	const c = new THREE.Color(hex);
	return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
};
/** Light that reaches everything in the room, lamp and sun aside. */
const fill = (a: Ambience) =>
	luminance(a.ambientColor) * a.ambientIntensity +
	((luminance(a.hemiSky) + luminance(a.hemiGround)) / 2) * a.hemiIntensity;

describe('ambienceAt', () => {
	test('every minute has valid colours and in-range numbers', () => {
		for (const a of all) {
			for (const k of COLORS) expect(a[k]).toMatch(/^#[0-9a-f]{6}$/);
			for (const k of Object.keys(NUMBERS) as (keyof typeof NUMBERS)[]) {
				expect(Number.isFinite(a[k])).toBe(true);
				expect(a[k]).toBeGreaterThanOrEqual(0);
				expect(a[k]).toBeLessThanOrEqual(NUMBERS[k][0]);
			}
			expect(a.sunPos).toHaveLength(3);
			for (const v of a.sunPos) expect(Number.isFinite(v)).toBe(true);
			// Always above the desk and in front of the back wall, or it would stop lighting them.
			expect(a.sunPos[1]).toBeGreaterThan(30);
			expect(a.sunPos[2]).toBeGreaterThan(0);
		}
	});

	test('nothing jumps between neighbouring minutes, midnight included', () => {
		for (let m = 0; m < DAY; m++) {
			const a = all[m];
			const b = all[(m + 1) % DAY];
			for (const k of Object.keys(NUMBERS) as (keyof typeof NUMBERS)[])
				expect(Math.abs(a[k] - b[k]), `${k} at minute ${m}`).toBeLessThanOrEqual(NUMBERS[k][1]);
			for (const k of COLORS) {
				const [x, y] = [rgb(a[k]), rgb(b[k])];
				for (let i = 0; i < 3; i++) expect(Math.abs(x[i] - y[i]), `${k} at minute ${m}`).toBeLessThanOrEqual(8);
			}
			for (let i = 0; i < 3; i++)
				expect(Math.abs(a.sunPos[i] - b.sunPos[i]), `sunPos at minute ${m}`).toBeLessThanOrEqual(4);
		}
	});

	test('accepts minutes outside one day', () => {
		expect(ambienceAt(DAY)).toEqual(ambienceAt(0));
		expect(ambienceAt(-60)).toEqual(ambienceAt(23 * 60));
	});

	test('the lamp carries the night and barely glows at midday', () => {
		expect(at(22).lampIntensity).toBeGreaterThan(at(12).lampIntensity * 4);
		expect(at(22).lampGlow).toBeGreaterThan(at(12).lampGlow);
		expect(at(12).lampGlow).toBeLessThan(0.2);
	});

	test('stars only at night', () => {
		expect(at(12).stars).toBe(0);
		expect(at(23).stars).toBeGreaterThan(0);
	});

	test('the late afternoon sun is low, warm and from the window side', () => {
		const a = at(17, 30);
		expect(a.sunPos[0]).toBeLessThan(0);
		expect(a.sunPos[1]).toBeLessThan(at(12).sunPos[1]);
		const [r, , b] = rgb(a.sunColor);
		expect(r).toBeGreaterThan(b + 60);
	});

	test('it is never too dark to read a label', () => {
		for (const a of all) expect(fill(a)).toBeGreaterThan(0.45);
	});
});

describe('AmbienceClock', () => {
	let visibility: DocumentVisibilityState = 'visible';
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date(2026, 11, 22, 12, 0, 30));
		visibility = 'visible';
		vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
	});
	afterEach(() => {
		vi.restoreAllMocks();
		vi.useRealTimers();
		history.replaceState(null, '', '/');
	});

	function start() {
		let clock!: AmbienceClock;
		const stop = $effect.root(() => {
			clock = new AmbienceClock();
		});
		return { clock, stop };
	}

	test('follows the local time and stops when destroyed', async () => {
		const { clock, stop } = start();
		await Promise.resolve();
		expect(clock.minutes).toBe(720);
		vi.advanceTimersByTime(60_000);
		expect(clock.minutes).toBe(721);
		stop();
		expect(vi.getTimerCount()).toBe(0);
		vi.setSystemTime(new Date(2026, 11, 22, 20, 0));
		document.dispatchEvent(new Event('visibilitychange'));
		expect(clock.minutes).toBe(721);
	});

	test('catches up when the tab becomes visible again', async () => {
		const { clock, stop } = start();
		await Promise.resolve();
		vi.setSystemTime(new Date(2026, 11, 22, 20, 15));
		visibility = 'hidden';
		document.dispatchEvent(new Event('visibilitychange'));
		expect(clock.minutes).toBe(720);
		visibility = 'visible';
		document.dispatchEvent(new Event('visibilitychange'));
		expect(clock.minutes).toBe(20 * 60 + 15);
		expect(clock.current).toEqual(ambienceAt(20 * 60 + 15));
		stop();
	});

	test('starts in the weather it is given, and a change of weather does not jump', async () => {
		let clock!: AmbienceClock;
		const stop = $effect.root(() => {
			clock = new AmbienceClock('rain');
		});
		await Promise.resolve();
		const before = clock.current;
		expect(before).toEqual(weathered(ambienceAt(720), 'rain'));
		clock.setWeather('snow');
		expect(clock.current).toEqual(before); // the fade starts here; it needs a browser's frames to go on
		stop();
	});

	test('?clock=HH:MM fixes the time in dev, and nonsense is ignored', async () => {
		history.replaceState(null, '', '/?clock=19:30');
		const fixed = start();
		await Promise.resolve();
		expect(fixed.clock.minutes).toBe(19 * 60 + 30);
		vi.advanceTimersByTime(180_000);
		expect(fixed.clock.minutes).toBe(19 * 60 + 30);
		fixed.stop();
		history.replaceState(null, '', '/?clock=25:99');
		const free = start();
		expect(free.clock.minutes).toBe(12 * 60 + 3);
		free.stop();
	});
});
