import { describe, expect, test } from 'vitest';
import { plushGlb, plushSoup, packGlb, TABLE } from '../../../tests/plush';
import { crop, dropLoose, tidy, weld } from './crop';
import { MAX_TRIANGLES, parseGlb, readScan, uris, writeScan } from './glb';
import { normalise, NothingLeft, shrink } from './shrink';
import { boundsOf, combine, middleAbove, tip, turned, type Quat, type Soup, type Stand } from './soup';

const UP: Quat = [0, 0, 0, 1];
const whole: Stand = { turn: UP, cut: -Infinity, ring: null };
/** Cuts the table, the cup and what floats beside it away. */
const bear: Stand = { turn: UP, cut: 0.012, ring: { x: 0, z: 0, r: 0.14 } };

/** How much of a picture looks like the table. */
function blue({ data }: { data: ArrayLike<number> }): number {
	let n = 0;
	for (let i = 0; i < data.length; i += 4) if (data[i + 2] > data[i] + 50) n++;
	return n / (data.length / 4);
}
/** Two triangles far apart, and one between them. */
function flat(position: number[]): Soup {
	const n = position.length / 3;
	return {
		position: new Float32Array(position),
		uv: new Float32Array(n * 2).map((_, i) => position[Math.floor(i / 2) * 3 + (i % 2)]),
		color: null,
		index: Uint32Array.from({ length: n }, (_, i) => i),
		part: new Uint16Array(n / 3),
		parts: [{ skin: -1, color: [1, 1, 1] }],
		skins: []
	};
}

describe('standing up', () => {
	test('a quarter turn towards the viewer brings what was on top to the front', () => {
		const [x, y, z] = turned(new Float32Array([0, 1, 0]), tip(Math.PI / 2, 0));
		expect([x, y, z].map((n) => Math.round(n * 1e6) / 1e6 + 0)).toEqual([0, 0, 1]);
	});
	test('turns add up in the order they were made', () => {
		const p = new Float32Array([0.3, -0.8, 0.5]);
		const [q1, q2] = [tip(Math.PI / 2, 0), tip(0, 0.4)];
		const both = turned(p, combine(q1, q2));
		turned(turned(p, q1), q2).forEach((n, i) => expect(both[i]).toBeCloseTo(n, 5));
		let round = UP;
		for (let i = 0; i < 4; i++) round = combine(round, tip(Math.PI / 2, 0));
		turned(p, round).forEach((n, i) => expect(n).toBeCloseTo(p[i], 5));
	});
	test('a lying scan stands up with one quarter turn', () => {
		const lying = plushSoup({ triangles: 4000, lying: true, alone: true });
		const up = boundsOf(turned(lying.position, tip(Math.PI / 2, 0)));
		const stands = boundsOf(plushSoup({ triangles: 4000, alone: true }).position);
		for (const k of [0, 1, 2]) expect(up.max[k] - up.min[k]).toBeCloseTo(stands.max[k] - stands.min[k], 3);
	});
	test('it is 1 tall, on the ground and in the middle afterwards', () => {
		const p = new Float32Array([10, 5, 3, 14, 7, 3, 12, 5, 9]);
		normalise(p);
		expect(boundsOf(p)).toEqual({ min: [-1, 0, -1.5], max: [1, 1, 1.5] });
	});
});

describe('cutting', () => {
	test('goes straight through a triangle and keeps its picture in place', () => {
		const cut = tidy(crop(flat([0, 0, 0, 2, 0, 0, 0, 2, 0]), { cut: 1, ring: null }));
		const { min, max } = boundsOf(cut.position);
		expect([min[1], max[0], max[1]]).toEqual([1, 1, 2]);
		for (let i = 0; i < cut.position.length / 3; i++) expect([cut.uv[i * 2], cut.uv[i * 2 + 1]]).toEqual([cut.position[i * 3], cut.position[i * 3 + 1]]);
	});
	test('nothing beside the ring is left', () => {
		const soup = plushSoup({ triangles: 8000 });
		const cut = tidy(crop(soup, bear));
		for (let i = 0; i < cut.position.length; i += 3) {
			expect(cut.position[i + 1]).toBeGreaterThan(0.0119);
			expect(Math.hypot(cut.position[i], cut.position[i + 2])).toBeLessThan(0.1403);
		}
	});
	test('without a cut everything stays', () => {
		const soup = plushSoup({ triangles: 4000 });
		expect(crop(soup, whole).index.length).toBe(soup.index.length);
	});
	test('floating crumbs go, but what belongs to it stays', () => {
		const soup = plushSoup({ triangles: 20_000 });
		const less = dropLoose(crop(soup, { cut: 0.012, ring: null }));
		expect(boundsOf(tidy(less).position).max[1]).toBeCloseTo(0.254, 2); // the ears
		expect(less.index.length).toBeLessThan(crop(soup, { cut: 0.012, ring: null }).index.length);
	});
	test('two things of about the same size both stay', () => {
		const two = flat([0, 0, 0, 1, 0, 0, 0, 1, 0, 5, 0, 0, 6, 0, 0, 5, 1, 0]);
		expect(dropLoose(two).index.length).toBe(6);
	});
	test('the middle is that of the thing, not of the table', () => {
		const { x, z } = middleAbove(plushSoup({ triangles: 8000 }).position, 0.02)!;
		expect(Math.hypot(x, z)).toBeLessThan(0.05);
		expect(middleAbove(new Float32Array([0, 0, 0]), 1)).toBeNull();
	});
	test('corners in the same place become one', () => {
		expect(weld(new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 0])).count).toBe(2);
	});
});

describe('shrinking', () => {
	test('a scan of 200,000 triangles comes down to a clean, small bear', { timeout: 60_000 }, async () => {
		const soup = plushSoup({ triangles: 200_000 });
		expect(soup.index.length / 3).toBeGreaterThan(190_000);
		const steps = new Set<string>();
		const { mesh, picture, half, triangles } = await shrink(soup, bear, (step) => steps.add(step));
		expect([...steps]).toEqual(['cutting', 'smoothing', 'painting']);
		expect(triangles[1]).toBeLessThanOrEqual(MAX_TRIANGLES);
		expect(triangles[1]).toBeGreaterThan(10_000);
		const { min, max } = boundsOf(mesh.position);
		expect(min[1]).toBeCloseTo(0, 5);
		expect(max[1]).toBeCloseTo(1, 5);
		expect(min[0] + max[0]).toBeCloseTo(0, 5);
		expect(half).toBeCloseTo(Math.max(max[0] - min[0], max[2] - min[2]) / 2, 5);
		expect([picture.width, picture.height]).toEqual([1024, 1024]);
		expect(blue(picture)).toBeLessThan(0.001); // no table left on it
	});
	test('the picture ends up in the right place', { timeout: 30_000 }, async () => {
		const { mesh, picture } = await shrink(plushSoup({ triangles: 30_000 }), bear);
		const at = (test: (x: number, y: number, z: number) => boolean) => {
			const sum = [0, 0, 0];
			let n = 0;
			for (let i = 0; i < mesh.position.length / 3; i++) {
				if (!test(mesh.position[i * 3], mesh.position[i * 3 + 1], mesh.position[i * 3 + 2])) continue;
				const [u, v] = [mesh.uv[i * 2], mesh.uv[i * 2 + 1]];
				const o = (Math.min(1023, Math.floor(v * 1024)) * 1024 + Math.min(1023, Math.floor(u * 1024))) * 4;
				for (let k = 0; k < 3; k++) sum[k] += picture.data[o + k];
				n++;
			}
			expect(n).toBeGreaterThan(3);
			return sum.map((s) => s / n);
		};
		const belly = at((x, y, z) => Math.abs(x) < 0.08 && y > 0.25 && y < 0.4 && z > 0.15);
		const back = at((x, y, z) => Math.abs(x) < 0.1 && y > 0.2 && y < 0.42 && z < -0.15);
		expect(belly[2]).toBeGreaterThan(140); // cream
		expect(back[2]).toBeLessThan(90); // fur
		expect(back[0]).toBeGreaterThan(back[2] + 60);
	});
	test('painted corners and plain colours end up in the picture too', { timeout: 30_000 }, async () => {
		const mean = async (colors: 'vertex' | 'plain') => {
			const { mesh, picture } = await shrink(plushSoup({ triangles: 6000, colors, alone: true }), whole);
			const [u, v] = mesh.uv;
			const o = (Math.floor(v * 1023) * 1024 + Math.floor(u * 1023)) * 4;
			return [...picture.data.subarray(o, o + 3)];
		};
		const [r, g, b] = await mean('plain');
		expect([r, g, b].map(Math.round)).toEqual([231, 89, 63]); // 0.8, 0.1, 0.05 as a screen shows them
		expect((await mean('vertex'))[0]).toBeGreaterThan(30);
	});
	test('a scan torn into single triangles still gets small', { timeout: 60_000 }, async () => {
		const s = plushSoup({ triangles: 60_000, alone: true });
		const pick = (from: Float32Array, size: number) => Float32Array.from({ length: s.index.length * size }, (_, i) => from[s.index[Math.floor(i / size)] * size + (i % size)]);
		const torn: Soup = { ...s, position: pick(s.position, 3), uv: pick(s.uv, 2), index: Uint32Array.from(s.index.keys()) };
		const { triangles } = await shrink(torn, whole);
		expect(triangles[1]).toBeLessThanOrEqual(MAX_TRIANGLES);
		expect(triangles[1]).toBeGreaterThan(8000);
	});
	test('says so when nothing is left', async () => {
		await expect(shrink(plushSoup({ triangles: 2000 }), { ...whole, cut: 9 })).rejects.toBeInstanceOf(NothingLeft);
	});
});

describe('files', () => {
	const mesh = async () => (await shrink(plushSoup({ triangles: 3000, alone: true }), whole)).mesh;
	const picture = new Uint8Array([1, 2, 3, 4, 5]);

	test('what is written can be read back', async () => {
		const m = await mesh();
		const back = readScan(writeScan({ ...m, picture }));
		expect(back.index).toEqual(m.index);
		expect(back.normal).toEqual(m.normal);
		expect(back.picture).toEqual(picture);
		m.position.forEach((n, i) => expect(Math.abs(back.position[i] - n)).toBeLessThan(1e-4));
		m.uv.forEach((n, i) => expect(Math.abs(back.uv[i] - n)).toBeLessThan(1e-4));
	});
	test('only its own kind of file is read', async () => {
		expect(() => readScan(plushGlb({ triangles: 2000 }))).toThrow();
		const good = writeScan({ ...(await mesh()), picture });
		const { json, bin } = parseGlb(good);
		const change = (f: (j: any) => void) => {
			const copy = structuredClone(json);
			f(copy);
			return packGlb(copy, Buffer.from(bin!));
		};
		expect(() => readScan(change(() => {}))).not.toThrow();
		for (const f of [
			(j: any) => (j.accessors[0].count = 1e9),
			(j: any) => (j.accessors[3].count = 90_000),
			(j: any) => (j.accessors[3].count -= 1),
			(j: any) => (j.bufferViews[1].byteOffset = 1e9),
			(j: any) => (j.nodes[0].scale = [1e9, 1e9, 1e9]),
			(j: any) => (j.nodes = []),
			(j: any) => (j.accessors[0].componentType = 5126)
		])
			expect(() => readScan(change(f)), String(f)).toThrow();
	});
	test('finds addresses anywhere in a file', () => {
		expect(uris({ images: [{ uri: 'a.png' }], extensions: { X: { deep: [{ URI: 'https://x' }] } } }).sort()).toEqual(['a.png', 'https://x']);
		let deep: unknown = { uri: 'found' };
		for (let i = 0; i < 50_000; i++) deep = [deep];
		expect(uris(deep)).toEqual(['found']);
	});
	test('the table is blue in the test picture', () => {
		expect(blue({ data: [...TABLE, 255] })).toBe(1); // or the check above would pass for nothing
	});
});
