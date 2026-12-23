/**
 * Real things, scanned with a phone and brought into the room. Each takes one of twelve fixed slots, so it can
 * be placed, put away and undone like any other piece. The model itself is a private file, like wall paint.
 */

const slots = ['scan-1', 'scan-2', 'scan-3', 'scan-4', 'scan-5', 'scan-6', 'scan-7', 'scan-8', 'scan-9', 'scan-10', 'scan-11', 'scan-12'] as const;
export type ScanId = (typeof slots)[number];
export const SCAN_IDS: readonly ScanId[] = slots;

export interface Scan {
	/** Names the stored file. */
	id: string;
	name: string;
	/** Real height, cm. */
	height: number;
	/** Radius of its footprint, cm. */
	half: number;
}
/** Only the slots in use. */
export type Scans = Partial<Record<ScanId, Scan>>;

export const MAX_NAME = 40;
export const SCAN_HEIGHT = { min: 3, max: 120 } as const;
/** Wider than this and there would be no room left to walk. */
export const SCAN_HALF = { min: 1, max: 45 } as const;
/** The largest stored model. */
export const MAX_SCAN_BYTES = 3 * 1024 * 1024;

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const isScan = (id: string): id is ScanId => (slots as readonly string[]).includes(id);
export const freeSlot = (scans: Scans): ScanId | null => SCAN_IDS.find((slot) => !scans[slot]) ?? null;

export function scanUrl(ownerId: string, id: string): string {
	return `/api/images/u/${ownerId}/scan/${id}.glb`;
}

/** One line of plain text: no control characters, nothing that turns the writing direction round. */
export function cleanName(raw: unknown): string {
	if (typeof raw !== 'string') return '';
	const line = raw.replace(/[\p{Cc}\u2028\u2029]/gu, ' ').replace(/[\u202a-\u202e\u2066-\u2069]/g, '');
	// Cutting may split a surrogate pair; half a character is no character.
	return line.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME).replace(/[\ud800-\udbff]$/, '').trim();
}

const size = (raw: unknown, { min, max }: { min: number; max: number }): number | null =>
	typeof raw === 'number' && Number.isFinite(raw) ? Math.round(Math.min(max, Math.max(min, raw)) * 10) / 10 : null;

/** Turns anything into scans the room can show. A slot that makes no sense is empty. */
export function normalizeScans(raw: unknown): Scans {
	const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
	const out: Scans = {};
	const seen = new Set<string>();
	for (const slot of SCAN_IDS) {
		const s = Object.hasOwn(r, slot) ? r[slot] : null;
		if (typeof s !== 'object' || s === null) continue;
		const { id, name, height, half } = s as Record<string, unknown>;
		const [high, wide] = [size(height, SCAN_HEIGHT), size(half, SCAN_HALF)];
		if (typeof id !== 'string' || !UUID.test(id) || seen.has(id) || high === null || wide === null) continue;
		seen.add(id);
		out[slot] = { id, name: cleanName(name) || 'My treasure', height: high, half: wide };
	}
	return out;
}
