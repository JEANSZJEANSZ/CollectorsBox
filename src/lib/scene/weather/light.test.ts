import { describe, expect, test } from 'vitest';
import * as THREE from 'three';
import { WEATHERS } from '#lib/shared/decor';
import { ambienceAt, mixAmbience, type Ambience } from '../ambience.svelte.ts';
import { lightningAt, weathered, type Weather } from './light';

const ALL = Object.keys(WEATHERS) as Weather[];
const GREY = ['cloudy', 'rain', 'storm', 'fog', 'snow'] as const;
const day = Array.from({ length: 144 }, (_, i) => ambienceAt(i * 10));
const luminance = (hex: string) => {
	const c = new THREE.Color(hex);
	return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
};
const warmth = (hex: string) => {
	const c = new THREE.Color(hex);
	return c.r - c.b;
};
const fill = (a: Ambience) => luminance(a.ambientColor) * a.ambientIntensity + ((luminance(a.hemiSky) + luminance(a.hemiGround)) / 2) * a.hemiIntensity;
const total = (a: Ambience) => a.bake[0] + a.bake[1] + a.bake[2];

describe('weathered', () => {
	test('clear weather leaves the light alone', () => {
		for (const a of day) expect(weathered(a, 'clear')).toEqual(a);
	});

	test('every weather gives valid light at every hour', () => {
		for (const w of ALL)
			for (const a of day) {
				const b = weathered(a, w);
				for (const k of ['ambientColor', 'hemiSky', 'hemiGround', 'sunColor', 'skyTop', 'skyBottom'] as const) expect(b[k]).toMatch(/^#[0-9a-f]{6}$/);
				for (const k of ['stars', 'clouds', 'lampGlow', 'wallLight'] as const) {
					expect(b[k]).toBeGreaterThanOrEqual(0);
					expect(b[k]).toBeLessThanOrEqual(1);
				}
				for (const v of [b.sunIntensity, b.ambientIntensity, b.hemiIntensity, b.lampIntensity, ...b.bake]) expect(v).toBeGreaterThanOrEqual(0);
			}
	});

	test('grey weather takes away sun and stars, cools the light and turns up the lamp', () => {
		for (const w of GREY)
			for (const a of day) {
				const b = weathered(a, w);
				expect(b.sunIntensity).toBeLessThan(a.sunIntensity * 0.7);
				expect(b.stars).toBe(0);
				expect(b.lampIntensity).toBeGreaterThan(a.lampIntensity);
				expect(b.bake[1]).toBeLessThanOrEqual(a.bake[1]);
				expect(warmth(b.ambientColor)).toBeLessThanOrEqual(warmth(a.ambientColor));
			}
	});

	test('it is never too dark to read a label, whatever the weather', () => {
		for (const w of ALL)
			for (const a of day) {
				const b = weathered(a, w);
				expect(fill(b), w).toBeGreaterThan(0.45);
				expect(total(b), w).toBeGreaterThan(total(a) * 0.85);
			}
	});

	test('spring, autumn and summer nights keep their stars', () => {
		for (const w of ['petals', 'leaves', 'fireflies'] as const) expect(weathered(ambienceAt(23 * 60), w).stars).toBeGreaterThan(0.8);
	});
});

test('mixing goes from one light to the other', () => {
	const [a, b] = [ambienceAt(720), weathered(ambienceAt(720), 'storm')];
	expect(mixAmbience(a, b, 0)).toEqual(a);
	const half = mixAmbience(a, b, 0.5);
	expect(half.sunIntensity).toBeCloseTo((a.sunIntensity + b.sunIntensity) / 2);
	expect(half.clouds).toBeCloseTo(b.clouds / 2);
});

test('lightning is slow, soft and rare', () => {
	const STEP = 1 / 60;
	let before = 0;
	let start = -Infinity;
	let glows = 0;
	for (let t = 0; t < 1800; t += STEP) {
		const now = lightningAt(t);
		expect(now).toBeGreaterThanOrEqual(0);
		expect(now).toBeLessThanOrEqual(1);
		// From dark to its brightest takes far longer than a flash.
		expect(Math.abs(now - before)).toBeLessThan(STEP / 0.5);
		if (before === 0 && now > 0) {
			expect(t - start).toBeGreaterThan(8);
			start = t;
			glows++;
		}
		if (before > 0 && now === 0) expect(t - start).toBeGreaterThan(0.6);
		before = now;
	}
	expect(glows).toBeGreaterThan(60);
});
