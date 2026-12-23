import type { Page } from '@playwright/test';
import { deflateSync } from 'node:zlib';

/** Fresh user per test so the persisted local DB never leaks state between runs. */
export async function login(page: Page, name = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e4)}`) {
	await page.goto(`/login/dev?as=${name}`);
	await page.waitForURL('**/');
	return name;
}

/** A tiny but valid WebP (1x1) so image routes have something real to serve. */
export const TINY_WEBP = Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA', 'base64');

export async function seedItem(
	page: Page,
	over: { id?: string; itemDate?: string; title?: string; capturedAt?: number } = {}
) {
	const id = over.id ?? crypto.randomUUID();
	const itemDate = over.itemDate ?? '2026-12-06';
	const meta = {
		id,
		itemDate,
		kind: 'card',
		title: over.title ?? 'Ticket',
		note: null,
		tag: 'concert',
		isPrivate: false,
		size: 'medium',
		aspect: 0.5,
		outline: null,
		capturedAt: over.capturedAt ?? Date.now(),
		timezone: 'UTC',
		hasBack: false
	};
	const res = await page.request.post('/api/items', {
		headers: { origin: new URL(page.url()).origin }, // production Kit rejects form posts without one
		multipart: {
			meta: JSON.stringify(meta),
			front: { name: 'front.webp', mimeType: 'image/webp', buffer: TINY_WEBP },
			thumb: { name: 'thumb.webp', mimeType: 'image/webp', buffer: TINY_WEBP }
		}
	});
	if (!res.ok()) throw new Error(`seed failed: ${res.status()} ${await res.text()}`);
	return id;
}

/** Saves a back wall painted in one colour from edge to edge, without the painting itself. Gives the picture's address. */
export async function paintBackWall(page: Page, color: string): Promise<string> {
	return page.evaluate(async (color) => {
		const canvas = document.createElement('canvas');
		canvas.width = 1024;
		canvas.height = 917;
		const g = canvas.getContext('2d')!;
		g.fillStyle = color;
		g.fillRect(0, 0, canvas.width, canvas.height);
		const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.9));
		const up = await fetch('/api/me/paint', { method: 'POST', body: blob });
		if (!up.ok) throw new Error(`upload ${up.status}`);
		const { id } = (await up.json()) as { id: string };
		const { decor } = (await (await fetch('/api/me/decor')).json()) as { decor: object };
		const put = await fetch('/api/me/decor', {
			method: 'PUT',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ ...decor, paint: { back: id, side: null } })
		});
		if (!put.ok) throw new Error(`decor ${put.status}`);
		const { user } = (await (await fetch('/api/me')).json()) as { user: { id: string } };
		return `/api/images/u/${user.id}/paint/${id}.webp`;
	}, color);
}

/** Encodes an RGB PNG from a per-pixel colour function. */
export function encodePng(w: number, h: number, pixel: (x: number, y: number) => [number, number, number]): Buffer {
	const crcTable = Array.from({ length: 256 }, (_, n) => {
		let c = n;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		return c >>> 0;
	});
	const crc = (buf: Buffer) => {
		let c = 0xffffffff;
		for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
		return (c ^ 0xffffffff) >>> 0;
	};
	const chunk = (type: string, data: Buffer) => {
		const len = Buffer.alloc(4);
		len.writeUInt32BE(data.length);
		const td = Buffer.concat([Buffer.from(type), data]);
		const c = Buffer.alloc(4);
		c.writeUInt32BE(crc(td));
		return Buffer.concat([len, td, c]);
	};
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(w, 0);
	ihdr.writeUInt32BE(h, 4);
	ihdr[8] = 8;
	ihdr[9] = 2;
	const raw = Buffer.alloc((w * 3 + 1) * h);
	for (let y = 0; y < h; y++) {
		raw[y * (w * 3 + 1)] = 0;
		for (let x = 0; x < w; x++) {
			const o = y * (w * 3 + 1) + 1 + x * 3;
			[raw[o], raw[o + 1], raw[o + 2]] = pixel(x, y);
		}
	}
	return Buffer.concat([
		Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
		chunk('IHDR', ihdr),
		chunk('IDAT', deflateSync(raw)),
		chunk('IEND', Buffer.alloc(0))
	]);
}

/** A valid RGB PNG (gradient) built by hand, so the capture test needs no binary fixture. */
export function makePng(w = 300, h = 450): Buffer {
	return encodePng(w, h, (x, y) => [200 - (y * 80) / h, 120 + (x * 80) / w, 90]);
}

/** A dark-red disc on a near-white background: something the cut-out model can find. */
export function makeObjectPng(w = 500, h = 500): Buffer {
	const r = Math.min(w, h) * 0.3;
	return encodePng(w, h, (x, y) =>
		(x - w / 2) ** 2 + (y - h / 2) ** 2 <= r * r ? [0xc8, 0x28, 0x28] : [0xf5, 0xf5, 0xf5]
	);
}
