import type { Decor } from '#lib/shared/decor';

/** Sounds that go on and on. */
export const LOOPS = ['rain', 'wind', 'breeze', 'crickets', 'crackle'] as const;
/** Sounds that happen now and then by themselves. */
export const CALLS = ['thunder', 'birds'] as const;
export type Voice = (typeof LOOPS)[number] | (typeof CALLS)[number];
/** How strong each sound is, 0 to 1. */
export type Mix = Record<Voice, number>;

export const SILENCE: Mix = { rain: 0, wind: 0, breeze: 0, crickets: 0, crackle: 0, thunder: 0, birds: 0 };

/** What can be heard in the room. `night` goes from 0 by day to 1 at night; `candle` is whether it burns. */
export function mixFor(weather: Decor['weather'], night: number, candle: boolean): Mix {
	const day = 1 - night;
	const outside: Record<Decor['weather'], Partial<Mix>> = {
		clear: { breeze: 0.45 * day, birds: day, crickets: 0.8 * night },
		cloudy: { breeze: 0.7, birds: 0.5 * day },
		rain: { rain: 0.75 },
		storm: { rain: 1, wind: 0.65, thunder: 1 },
		snow: { wind: 0.75 },
		fog: { wind: 0.5 },
		petals: { breeze: 0.6, birds: day, crickets: 0.3 * night },
		leaves: { breeze: 1, wind: 0.2, birds: 0.4 * day },
		fireflies: { breeze: 0.35 * day, birds: day, crickets: night }
	};
	return { ...SILENCE, ...outside[weather], crackle: candle ? 1 : 0 };
}
