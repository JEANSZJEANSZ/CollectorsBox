import { getContext, setContext } from 'svelte';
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
}

/** Light for a local time given as minutes since midnight. */
export function ambienceAt(_minutesOfDay: number): Ambience {
	return {
		ambientColor: '#fff1dc',
		ambientIntensity: 1.6,
		hemiSky: '#fff6e6',
		hemiGround: '#8a6a4d',
		hemiIntensity: 0.6,
		sunColor: '#ffe2b8',
		sunIntensity: 1.7,
		sunPos: [-70, 130, 90],
		lampIntensity: 900,
		lampGlow: 0.6,
		skyTop: '#fff3cf',
		skyBottom: '#fff3cf',
		stars: 0
	};
}

function minutesNow(): number {
	const d = new Date();
	return d.getHours() * 60 + d.getMinutes();
}

/** Reactive clock: read `ambience.current` in the scene. */
export class AmbienceClock {
	minutes = $state(minutesNow());
	current = $derived(ambienceAt(this.minutes));
}

const KEY = Symbol('ambience');
export function provideAmbience(clock: AmbienceClock): AmbienceClock {
	return setContext(KEY, clock);
}
export function useAmbience(): AmbienceClock {
	return getContext<AmbienceClock>(KEY);
}
