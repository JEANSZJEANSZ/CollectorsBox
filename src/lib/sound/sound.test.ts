import { beforeEach, describe, expect, test } from 'vitest';
import { WEATHERS, type Decor } from '#lib/shared/decor';
import { CALLS, LOOPS, mixFor, SILENCE } from './mix';
import { DEFAULT_SOUND, loadSound, loudness, normalizeSound, saveSound } from './settings';
import { VOICES, type Channels, type Sound } from './voices';

describe('settings', () => {
	beforeEach(() => localStorage.clear());

	test('silent until someone switches it on', () => {
		expect(loadSound().on).toBe(false);
	});
	test('remembered on the device', () => {
		saveSound({ on: true, volume: 0.3 });
		expect(loadSound()).toEqual({ on: true, volume: 0.3 });
	});
	test('nonsense becomes something usable', () => {
		expect(normalizeSound({ on: 'yes', volume: 7 })).toEqual({ on: false, volume: 1 });
		expect(normalizeSound({ on: true, volume: NaN })).toEqual({ on: true, volume: DEFAULT_SOUND.volume });
		expect(normalizeSound(null)).toEqual(DEFAULT_SOUND);
		localStorage.setItem('cb-sound', '{half');
		expect(loadSound()).toEqual(DEFAULT_SOUND);
	});
	test('works without storage', () => {
		const blocked = () => {
			throw new DOMException('no', 'SecurityError');
		};
		expect(() => saveSound({ on: true, volume: 1 }, blocked)).not.toThrow();
		expect(loadSound(blocked)).toEqual(DEFAULT_SOUND);
	});
	test('the slider goes from nothing to everything', () => {
		expect([loudness(0), loudness(1)]).toEqual([0, 1]);
	});
});

const weathers = Object.keys(WEATHERS) as Decor['weather'][];

describe('mixFor', () => {
	test('each weather has its own sounds', () => {
		expect(mixFor('rain', 0, false).rain).toBeGreaterThan(0);
		expect(mixFor('storm', 0, false).thunder).toBeGreaterThan(0);
		for (const w of ['storm', 'snow', 'fog'] as const) expect(mixFor(w, 1, false).wind).toBeGreaterThan(0);
		for (const w of weathers) if (w !== 'storm') expect(mixFor(w, 0, false).thunder).toBe(0);
	});
	test('birds by day, crickets at night', () => {
		for (const w of ['clear', 'fireflies'] as const) {
			expect(mixFor(w, 0, false)).toMatchObject({ birds: 1, crickets: 0 });
			expect(mixFor(w, 1, false).birds).toBe(0);
			expect(mixFor(w, 1, false).crickets).toBeGreaterThan(0.5);
		}
	});
	test('the candle crackles only while it burns', () => {
		expect(mixFor('clear', 1, true).crackle).toBe(1);
		expect(mixFor('clear', 1, false).crackle).toBe(0);
	});
});

describe('voices', () => {
	const RATE = 44100;
	/** The same numbers every time. */
	function random() {
		let s = 7;
		return () => (s = (s * 48271) % 2147483647) / 2147483647;
	}
	const made = Object.fromEntries((Object.keys(VOICES) as Sound[]).map((id) => [id, VOICES[id](RATE, random())])) as Record<Sound, Channels>;
	const peak = (id: Sound) => Math.max(...made[id].map((c) => c.reduce((top, v) => Math.max(top, Math.abs(v)), 0)));

	test('every sample is a number, and every sound can be heard', () => {
		for (const id of Object.keys(made) as Sound[]) {
			for (const c of made[id]) expect(c.every(Number.isFinite), id).toBe(true);
			expect(peak(id), id).toBeGreaterThan(0.03);
		}
	});

	test('nothing clips, even if everything is at its loudest in the same instant', () => {
		for (const w of weathers)
			for (const night of [0, 0.5, 1]) {
				const mix = { ...SILENCE, ...mixFor(w, night, true) };
				const top = [...LOOPS, ...CALLS].reduce((sum, id) => sum + mix[id] * peak(id), 0) + peak('thud') * 0.8;
				expect(top, w).toBeLessThan(1);
			}
	});

	test('loops have no click where they start again', () => {
		for (const id of LOOPS)
			for (const c of made[id]) {
				let biggest = 0;
				for (let i = 1; i < c.length; i++) biggest = Math.max(biggest, Math.abs(c[i] - c[i - 1]));
				expect(Math.abs(c[0] - c[c.length - 1]), id).toBeLessThanOrEqual(biggest);
			}
	});

	test('short sounds begin and end in silence', () => {
		for (const id of [...CALLS, 'thud', 'tap'] as const)
			for (const c of made[id]) {
				expect(Math.abs(c[0]), id).toBeLessThan(0.005);
				expect(Math.abs(c[c.length - 1]), id).toBeLessThan(0.005);
			}
	});
});
