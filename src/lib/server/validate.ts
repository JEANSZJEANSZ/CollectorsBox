import {
	KINDS,
	SIZES,
	TAGS,
	type LayoutUpdate,
	type NewItemMeta,
	type Quat,
	type Vec3
} from '#lib/shared/types';

export class ValidationError extends Error {}
export class NotFoundError extends Error {}

const DAY = 86_400_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(msg: string): never {
	throw new ValidationError(msg);
}

export function isRealDate(s: unknown): s is string {
	if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
	const d = new Date(`${s}T00:00:00Z`);
	return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function parseText(v: unknown, max: number, name: string): string | null {
	if (v === null || v === undefined) return null;
	if (typeof v !== 'string') fail(`${name} must be text`);
	const t = v.trim();
	if (t.length > max) fail(`${name} is too long`);
	return t === '' ? null : t;
}

function parseOutline(v: unknown, kind: string): [number, number][] | null {
	if (kind === 'card') {
		if (v !== null && v !== undefined) fail('cards have no outline');
		return null;
	}
	if (!Array.isArray(v) || v.length < 3 || v.length > 128) fail('outline needs 3 to 128 points');
	return v.map((p) => {
		if (!Array.isArray(p) || p.length !== 2) fail('bad outline point');
		const [x, y] = p;
		for (const n of [x, y]) {
			if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > 1) fail('outline point out of range');
		}
		return [x, y] as [number, number];
	});
}

export function parseNewItemMeta(raw: unknown, now: number = Date.now()): NewItemMeta {
	if (typeof raw !== 'object' || raw === null) fail('meta must be an object');
	const r = raw as Record<string, unknown>;
	if (typeof r.id !== 'string' || !UUID.test(r.id)) fail('bad id');
	if (!isRealDate(r.itemDate)) fail('bad itemDate');
	if (!(KINDS as readonly unknown[]).includes(r.kind)) fail('bad kind');
	if (!(TAGS as readonly unknown[]).includes(r.tag)) fail('bad tag');
	if (!(SIZES as readonly unknown[]).includes(r.size)) fail('bad size');
	if (typeof r.aspect !== 'number' || !Number.isFinite(r.aspect) || r.aspect < 0.05 || r.aspect > 20)
		fail('bad aspect');
	if (typeof r.capturedAt !== 'number' || !Number.isFinite(r.capturedAt)) fail('bad capturedAt');
	if (r.capturedAt < now - 30 * DAY || r.capturedAt > now + DAY) fail('capturedAt out of range');
	if (typeof r.timezone !== 'string') fail('bad timezone');
	try {
		new Intl.DateTimeFormat('en-CA', { timeZone: r.timezone });
	} catch {
		fail('bad timezone');
	}
	if (typeof r.isPrivate !== 'boolean') fail('bad isPrivate');
	if (typeof r.hasBack !== 'boolean') fail('bad hasBack');
	return {
		id: r.id,
		itemDate: r.itemDate,
		kind: r.kind as NewItemMeta['kind'],
		title: parseText(r.title, 80, 'title'),
		note: parseText(r.note, 1000, 'note'),
		tag: r.tag as NewItemMeta['tag'],
		isPrivate: r.isPrivate,
		size: r.size as NewItemMeta['size'],
		aspect: r.aspect,
		outline: parseOutline(r.outline, r.kind as string),
		capturedAt: r.capturedAt,
		timezone: r.timezone,
		hasBack: r.hasBack
	};
}

function finiteTuple(v: unknown, n: number, name: string): number[] {
	if (!Array.isArray(v) || v.length !== n || !v.every((x) => typeof x === 'number' && Number.isFinite(x)))
		fail(`bad ${name}`);
	return v as number[];
}

export function parseLayoutUpdates(raw: unknown): LayoutUpdate[] {
	if (!Array.isArray(raw) || raw.length < 1 || raw.length > 100) fail('send 1 to 100 updates');
	return raw.map((u) => {
		if (typeof u !== 'object' || u === null) fail('bad update');
		const r = u as Record<string, unknown>;
		if (typeof r.id !== 'string' || r.id === '') fail('bad id');
		if (r.location !== 'desk' && r.location !== 'box') fail('bad location');
		if (typeof r.layoutUpdatedAt !== 'number' || !Number.isFinite(r.layoutUpdatedAt)) fail('bad layoutUpdatedAt');
		// A clock set far ahead would freeze this item's layout on every other device.
		if (r.layoutUpdatedAt > Date.now() + 5 * 60_000) fail('layoutUpdatedAt is in the future');
		if (r.location === 'box') {
			return { id: r.id, location: 'box', pos: null, rot: null, layoutUpdatedAt: r.layoutUpdatedAt };
		}
		const pos = finiteTuple(r.pos, 3, 'pos') as Vec3;
		const rot = finiteTuple(r.rot, 4, 'rot') as Quat;
		const norm = Math.hypot(...rot);
		if (Math.abs(norm - 1) > 1e-3) fail('rot must be a unit quaternion');
		return { id: r.id, location: 'desk', pos, rot, layoutUpdatedAt: r.layoutUpdatedAt };
	});
}
