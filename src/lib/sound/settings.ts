/** Whether the room makes sound, and how loud. Kept on this device; it is not part of the decor. */
export interface SoundSettings {
	on: boolean;
	/** 0 to 1. */
	volume: number;
}

const KEY = 'cb-sound';
export const DEFAULT_SOUND: SoundSettings = { on: false, volume: 0.7 };

/** Turns anything into settings that can be used. */
export function normalizeSound(raw: unknown): SoundSettings {
	const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
	const volume = typeof r.volume === 'number' && Number.isFinite(r.volume) ? Math.min(1, Math.max(0, r.volume)) : DEFAULT_SOUND.volume;
	return { on: r.on === true, volume };
}

/** `store` is a function because even touching localStorage can throw, in a private window for instance. */
export function loadSound(store: () => Storage = () => localStorage): SoundSettings {
	try {
		return normalizeSound(JSON.parse(store().getItem(KEY) ?? 'null'));
	} catch {
		return { ...DEFAULT_SOUND };
	}
}
export function saveSound(settings: SoundSettings, store: () => Storage = () => localStorage): void {
	try {
		store().setItem(KEY, JSON.stringify(settings));
	} catch {
		// Not remembered then; it still works until the page is closed.
	}
}

/** Ears hear loudness in ratios, so the slider follows a curve to feel even. */
export const loudness = (volume: number) => volume * volume;
