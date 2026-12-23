import type { Voice } from './mix';

/**
 * Every sound, worked out in code: plain functions that fill arrays of samples between -1 and 1.
 * They know nothing about the browser's audio, so they can be measured in a test.
 */

export type Channels = Float32Array<ArrayBuffer>[];
export type Random = () => number;

const TAU = Math.PI * 2;
/** What changes slowly is only worked out once in so many samples, or making a sound would hold up a phone. */
const SLOWLY = 32;
const samples = (rate: number, seconds: number) => new Float32Array(Math.round(rate * seconds));

/** A filter that lets one band through (or everything below it), with a frequency that may move. */
function filter(kind: 'low' | 'band', rate: number, width: number) {
	let low = 0;
	let band = 0;
	let f = 0;
	let was = 0;
	return (x: number, hz: number) => {
		if (hz !== was) f = 2 * Math.sin((Math.PI * Math.min((was = hz), rate / 7)) / rate);
		low += f * band;
		band += f * (x - low - width * band);
		return kind === 'low' ? low : band * width;
	};
}

/** Makes a bit extra and blends it into the start, so the end runs into the beginning without a click. */
function seamless(rate: number, seconds: number, make: (out: Float32Array<ArrayBuffer>) => void): Float32Array<ArrayBuffer> {
	const long = samples(rate, seconds + 0.5);
	make(long);
	const out = long.slice(0, Math.round(rate * seconds));
	const extra = long.length - out.length;
	for (let i = 0; i < extra; i++) {
		const k = (i / extra) * (Math.PI / 2);
		out[i] = out[i] * Math.sin(k) + long[out.length + i] * Math.cos(k);
	}
	return out;
}

/** Brings the loudest sample to `peak`. */
function level(channels: Channels, peak: number): Channels {
	let top = 0;
	for (const c of channels) for (const v of c) top = Math.max(top, Math.abs(v));
	if (top > 0) for (const c of channels) for (let i = 0; i < c.length; i++) c[i] *= peak / top;
	return channels;
}
/** Adds a short sound to a loop; what runs past the end carries on at the start. */
function drop(out: Float32Array, at: number, length: number, value: (i: number) => number) {
	for (let i = 0; i < length; i++) out[(at + i) % out.length] += value(i);
}

/** Rain on the roof and the glass, as it sounds from a chair inside: a soft hush with dull taps. */
function rain(rate: number, random: Random): Channels {
	const side = () => {
		const out = seamless(rate, 9, (o) => {
			const hush = filter('low', rate, 1.2);
			const body = filter('band', rate, 0.9);
			for (let i = 0; i < o.length; i++) {
				const white = random() * 2 - 1;
				o[i] = hush(white, 1100) * 0.55 + body(white, 420) * 0.5;
			}
		});
		for (let n = 0; n < 9 * 26; n++) {
			const pitch = 260 + 900 * random() ** 2;
			const loud = 0.05 + 0.2 * random() ** 3;
			drop(out, Math.floor(random() * out.length), Math.round(rate * 0.05), (i) => Math.sin((TAU * pitch * i) / rate) * Math.exp(-i / rate / 0.009) * Math.min(1, i / (rate * 0.0015)) * loud);
		}
		return out;
	};
	return level([side(), side()], 0.34);
}

/** Wind round the house: noise through a band that slowly climbs and sinks. */
function wind(rate: number, random: Random): Channels {
	const SECONDS = 16;
	const side = (shift: number) =>
		seamless(rate, SECONDS, (o) => {
			const howl = filter('band', rate, 0.35);
			const low = filter('low', rate, 1.4);
			let gust = 0;
			for (let i = 0; i < o.length; i++) {
				if (i % SLOWLY === 0) {
					// Whole turns in one loop, so the end meets the beginning.
					const t = (i / rate / SECONDS) * TAU;
					gust = 0.5 + 0.28 * Math.sin(t * 2 + shift) + 0.22 * Math.sin(t * 5 + 1.7);
				}
				const white = random() * 2 - 1;
				o[i] = (howl(white, 210 + 260 * gust) * 0.8 + low(white, 150) * 0.9) * (0.25 + 0.75 * gust);
			}
		});
	return level([side(0), side(0.9)], 0.26);
}

/** A mild breeze in the leaves. */
function breeze(rate: number, random: Random): Channels {
	const SECONDS = 13;
	const side = (shift: number) =>
		seamless(rate, SECONDS, (o) => {
			const leaves = filter('band', rate, 1.1);
			const air = filter('low', rate, 1.4);
			let sway = 0;
			for (let i = 0; i < o.length; i++) {
				if (i % SLOWLY === 0) {
					const t = (i / rate / SECONDS) * TAU;
					sway = 0.5 + 0.3 * Math.sin(t * 2 + shift) + 0.2 * Math.sin(t * 3 + 2);
				}
				const white = random() * 2 - 1;
				o[i] = leaves(white, 1500 + 700 * sway) * 0.4 * sway * sway + air(white, 320) * 0.6 * (0.4 + 0.6 * sway);
			}
		});
	return level([side(0), side(1.1)], 0.3);
}

/** Three crickets at different distances, each keeping its own time. */
function crickets(rate: number, random: Random): Channels {
	const SECONDS = 12;
	const [left, right] = [samples(rate, SECONDS), samples(rate, SECONDS)];
	for (const { pitch, songs, pulses, loud, pan } of [
		{ pitch: 4150, songs: 14, pulses: 3, loud: 1, pan: 0.3 },
		{ pitch: 4480, songs: 11, pulses: 4, loud: 0.5, pan: 0.8 },
		{ pitch: 3870, songs: 17, pulses: 2, loud: 0.35, pan: 0.55 }
	])
		for (let song = 0; song < songs; song++) {
			const start = ((song + 0.3 * random()) / songs) * SECONDS;
			for (let p = 0; p < pulses; p++) {
				const at = Math.round((start + p * 0.052) * rate);
				const length = Math.round(rate * 0.036);
				const chirp = (i: number) => Math.sin((TAU * pitch * i) / rate) * Math.sin((Math.PI * i) / length) ** 2 * loud * (0.7 + 0.3 * (p / pulses));
				drop(left, at, length, (i) => chirp(i) * Math.cos((pan * Math.PI) / 2));
				drop(right, at, length, (i) => chirp(i) * Math.sin((pan * Math.PI) / 2));
			}
		}
	return level([left, right], 0.07);
}

/** A candle, close by: a few tiny dry ticks over almost nothing. */
function crackle(rate: number, random: Random): Channels {
	const out = seamless(rate, 14, (o) => {
		const flame = filter('low', rate, 1.4);
		for (let i = 0; i < o.length; i++) o[i] = flame(random() * 2 - 1, 240) * 0.12;
	});
	let at = 0;
	while (at < 14) {
		at += 0.12 + 1.3 * random() ** 2;
		const loud = 0.15 + 0.85 * random() ** 3;
		const snap = filter('band', rate, 0.5);
		const hz = 1300 + 1900 * random();
		drop(out, Math.floor(at * rate), Math.round(rate * 0.02), (i) => snap(random() * 2 - 1, hz) * Math.exp(-i / rate / 0.003) * loud);
	}
	return level([out], 0.08);
}

/** Thunder far away: no crack, only a long low roll. */
function thunder(rate: number, random: Random): Channels {
	const SECONDS = 7;
	const out = samples(rate, SECONDS);
	const low = filter('low', rate, 1);
	const lower = filter('low', rate, 1.2);
	const rolls = Array.from({ length: 4 }, (_, i) => ({ at: 0.7 + i * (0.7 + 0.5 * random()), loud: 1 - i * 0.18 }));
	for (let i = 0; i < out.length; i++) {
		const t = i / rate;
		let swell = 0;
		for (const r of rolls) swell += r.loud * Math.exp(-(((t - r.at) / (t < r.at ? 0.35 : 0.9)) ** 2));
		const end = Math.min(1, t / 0.4, (SECONDS - t) / 1.5);
		// Phone speakers can't play the deepest part, so there is some low middle in it too.
		out[i] = lower(low(random() * 2 - 1, 260), 480) * swell * end;
	}
	return level([out], 0.2);
}

/** One small bird: a few whistled notes that glide up or down. */
function birds(rate: number, random: Random): Channels {
	const notes = 2 + Math.floor(random() * 4);
	const gap = 0.13 + 0.09 * random();
	const out = samples(rate, notes * gap + 0.25);
	const base = 2300 + 1100 * random();
	const rise = random() < 0.5 ? -1 : 1;
	for (let n = 0; n < notes; n++) {
		const from = base * (1 + 0.14 * (random() - 0.5));
		const to = from * (1 + rise * (0.08 + 0.16 * random()));
		const length = Math.round(rate * (0.07 + 0.07 * random()));
		const loud = 0.6 + 0.4 * random();
		let turn = 0;
		drop(out, Math.round((0.01 + n * gap) * rate), length, (i) => {
			const k = i / length;
			turn += (TAU * (from + (to - from) * k)) / rate;
			return (Math.sin(turn) + 0.12 * Math.sin(turn * 2)) * Math.sin(Math.PI * k) ** 2 * loud;
		});
	}
	return level([out], 0.07);
}

/** Something wooden set down on the floor. */
function thud(rate: number, random: Random): Channels {
	const out = samples(rate, 0.35);
	const knock = filter('low', rate, 1);
	let turn = 0;
	for (let i = 0; i < out.length; i++) {
		const t = i / rate;
		turn += (TAU * (140 + 120 * Math.exp(-t / 0.022))) / rate;
		const end = Math.min(1, t / 0.003, (0.35 - t) / 0.05);
		out[i] = (Math.sin(turn) * Math.exp(-t / 0.06) + knock(random() * 2 - 1, 900) * 1.3 * Math.exp(-t / 0.022)) * end;
	}
	return level([out], 0.25);
}

/** A ticket or a card landing on the desk. */
function tap(rate: number, random: Random): Channels {
	const out = samples(rate, 0.12);
	const paper = filter('band', rate, 0.8);
	const desk = filter('low', rate, 1);
	for (let i = 0; i < out.length; i++) {
		const t = i / rate;
		const white = random() * 2 - 1;
		const end = Math.min(1, t / 0.002, (0.12 - t) / 0.03);
		out[i] = (paper(white, 1900) * 0.8 * Math.exp(-t / 0.014) + desk(white, 420) * 1.1 * Math.exp(-t / 0.02)) * end;
	}
	return level([out], 0.2);
}

export type Sound = Voice | 'thud' | 'tap';
export const VOICES: Record<Sound, (rate: number, random: Random) => Channels> = { rain, wind, breeze, crickets, crackle, thunder, birds, thud, tap };
