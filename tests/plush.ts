import { encodePng } from '../e2e/helpers';
import type { Soup } from '../src/lib/scan/soup';

/**
 * A stand-in for a phone scan, made in code: a lumpy bear with a painted texture, sitting on a table
 * next to a cup, with a few crumbs floating about. Metres, as scanning apps export.
 */
export interface PlushOptions {
	/** About how many triangles, all together. */
	triangles?: number;
	/** Leave the table, the cup and the crumbs out. */
	alone?: boolean;
	/** As many scans come in: on its back. */
	lying?: boolean;
	colors?: 'texture' | 'vertex' | 'plain';
	/** Changes the description of the file before it is packed. */
	tamper?: (json: Record<string, any>) => void;
}

type Rgb = [number, number, number];
const FUR: Rgb = [176, 112, 66];
const CREAM: Rgb = [238, 214, 172];
const DARK: Rgb = [44, 30, 26];
const RED: Rgb = [196, 52, 46];
/** The table top and the cup share a cell; nothing on the bear is this colour. */
export const TABLE: Rgb = [70, 120, 190];

interface Ball {
	at: Rgb;
	size: Rgb;
	/** Column and row in the 4 by 4 texture. */
	cell: [number, number];
	/** Share of the triangles. */
	share: number;
}
const BALLS: Ball[] = [
	{ at: [0, 0.075, 0], size: [0.07, 0.08, 0.062], cell: [0, 0], share: 0.28 }, // body
	{ at: [0, 0.185, 0.005], size: [0.06, 0.055, 0.055], cell: [1, 0], share: 0.24 }, // head
	{ at: [0, 0.17, 0.055], size: [0.024, 0.018, 0.018], cell: [2, 0], share: 0.04 }, // snout
	{ at: [-0.045, 0.232, 0], size: [0.022, 0.022, 0.012], cell: [3, 0], share: 0.04 }, // ears
	{ at: [0.045, 0.232, 0], size: [0.022, 0.022, 0.012], cell: [3, 0], share: 0.04 },
	{ at: [-0.08, 0.1, 0.02], size: [0.022, 0.045, 0.024], cell: [0, 1], share: 0.06 }, // arms
	{ at: [0.08, 0.1, 0.02], size: [0.022, 0.045, 0.024], cell: [0, 1], share: 0.06 },
	{ at: [-0.045, 0.026, 0.06], size: [0.026, 0.026, 0.045], cell: [1, 1], share: 0.07 }, // legs
	{ at: [0.045, 0.026, 0.06], size: [0.026, 0.026, 0.045], cell: [1, 1], share: 0.07 },
	{ at: [0, 0.128, 0.012], size: [0.058, 0.012, 0.055], cell: [2, 1], share: 0.03 } // scarf
];
const CUP: Ball = { at: [0.19, 0.04, 0.02], size: [0.035, 0.045, 0.035], cell: [3, 3], share: 0.02 };

/** The painting on each cell; u runs round, v from top to bottom. */
function paint([column, row]: [number, number], u: number, v: number): Rgb {
	const weave = 1 + 0.1 * Math.sin(u * 160) * Math.sin(v * 160);
	const shade = ([r, g, b]: Rgb): Rgb => [r * weave, g * weave, b * weave].map((c) => Math.min(255, Math.round(c))) as Rgb;
	// u = 0.25 is the front.
	const front = Math.hypot((u - 0.25) * 2, v - 0.5);
	if (row === 0 && column === 0) return shade(front < 0.26 ? CREAM : FUR);
	if (row === 0 && column === 1) {
		for (const side of [-1, 1]) if (Math.hypot((u - 0.25 - side * 0.065) * 2, v - 0.42) < 0.055) return DARK;
		return shade(FUR);
	}
	if (row === 0 && column === 2) return Math.hypot((u - 0.25) * 2, v - 0.36) < 0.16 ? DARK : shade(CREAM);
	if (row === 0 && column === 3) return shade(front < 0.3 ? CREAM : FUR);
	if (row === 1 && column === 1) return shade(front < 0.24 ? CREAM : FUR);
	if (row === 1 && column === 2) return shade(Math.floor(u * 24) % 2 ? RED : CREAM);
	if (row === 3) return TABLE;
	return shade(FUR);
}

const SIDE = 1024;
const pixel = (x: number, y: number): Rgb => {
	const [cx, cy] = [(x / SIDE) * 4, (y / SIDE) * 4];
	const [column, row] = [Math.floor(cx), Math.floor(cy)];
	return paint([column, row], cx - column, cy - row);
};
let picture: Buffer | undefined;
const texture = () => (picture ??= encodePng(SIDE, SIDE, pixel));

class Builder {
	position: number[] = [];
	uv: number[] = [];
	color: number[] = [];
	index: number[] = [];

	#point(p: Rgb, cell: [number, number], u: number, v: number) {
		this.position.push(...p);
		// A hair inside the cell, so neighbours don't bleed in.
		this.uv.push((cell[0] + 0.01 + u * 0.98) / 4, (cell[1] + 0.01 + v * 0.98) / 4);
		this.color.push(...paint(cell, u, v).map((c) => ((c / 255) ** 2.2)));
	}
	#grid(rows: number, columns: number, from: number) {
		for (let r = 0; r < rows; r++)
			for (let c = 0; c < columns; c++) {
				const [a, b] = [from + r * (columns + 1) + c, from + (r + 1) * (columns + 1) + c];
				this.index.push(a, a + 1, b, a + 1, b + 1, b);
			}
	}
	ball({ at, size, cell }: Ball, triangles: number) {
		const rows = Math.max(6, Math.round(Math.sqrt(triangles / 4)));
		const columns = rows * 2;
		const from = this.position.length / 3;
		for (let r = 0; r <= rows; r++)
			for (let c = 0; c <= columns; c++) {
				const [u, v] = [c / columns, r / rows];
				const [q, p] = [u * Math.PI * 2, v * Math.PI];
				const way: Rgb = [Math.cos(q) * Math.sin(p), Math.cos(p), Math.sin(q) * Math.sin(p)];
				const [x, y, z] = way;
				const lump = 1 + 0.035 * Math.sin(7 * x + 2) * Math.sin(8 * y) * Math.cos(6 * z) + 0.008 * Math.sin(31 * x) * Math.sin(29 * y) * Math.sin(37 * z);
				this.#point(way.map((w, k) => at[k] + w * size[k] * lump) as Rgb, cell, u, v);
			}
		this.#grid(rows, columns, from);
	}
	table(triangles: number) {
		const n = Math.max(4, Math.round(Math.sqrt(triangles / 2)));
		const from = this.position.length / 3;
		for (let r = 0; r <= n; r++)
			for (let c = 0; c <= n; c++) {
				const [x, z] = [(c / n - 0.5) * 0.6, (r / n - 0.5) * 0.6];
				this.#point([x, 0.002 * Math.sin(x * 40) * Math.cos(z * 33), z], [0, 3], c / n, r / n);
			}
		this.#grid(n, n, from);
	}
	crumb(x: number, y: number, z: number) {
		const from = this.position.length / 3;
		for (const [dx, dy, dz] of [[0, 0, 0], [0.003, 0, 0], [0, 0.003, 0], [0, 0, 0.003]]) this.#point([x + dx, y + dy, z + dz], [2, 3], 0.5, 0.5);
		for (const i of [0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3]) this.index.push(from + i);
	}
}

function build({ triangles = 12_000, alone = false, lying = false }: PlushOptions) {
	const b = new Builder();
	const bear = alone ? triangles : triangles * 0.75;
	for (const ball of BALLS) b.ball(ball, bear * (ball.share / 0.93));
	if (!alone) {
		b.ball(CUP, triangles * 0.05);
		b.table(triangles * 0.2);
		for (let i = 0; i < 6; i++) b.crumb(0.2 * Math.cos(i), 0.12 + i * 0.03, 0.2 * Math.sin(i));
	}
	const position = new Float32Array(b.position);
	if (lying) for (let i = 0; i < position.length; i += 3) [position[i + 1], position[i + 2]] = [position[i + 2], -position[i + 1]];
	return { position, uv: new Float32Array(b.uv), color: new Float32Array(b.color), index: new Uint32Array(b.index) };
}

/** The same scan as it is after opening, for tests without a browser. */
export function plushSoup(options: PlushOptions = {}): Soup {
	const { position, uv, color, index } = build(options);
	const { colors = 'texture' } = options;
	const data = new Uint8ClampedArray(SIDE * SIDE * 4).fill(255);
	if (colors === 'texture') for (let i = 0; i < SIDE * SIDE; i++) data.set(pixel(i % SIDE, Math.floor(i / SIDE)), i * 4);
	return {
		position,
		uv,
		color: colors === 'vertex' ? Uint8Array.from(color, (c) => Math.round(255 * c ** (1 / 2.2))) : null,
		index,
		part: new Uint16Array(index.length / 3),
		parts: [{ skin: colors === 'texture' ? 0 : -1, color: colors === 'plain' ? [0.8, 0.1, 0.05] : [1, 1, 1] }],
		skins: colors === 'texture' ? [{ width: SIDE, height: SIDE, data, wrapU: 'repeat', wrapV: 'repeat' }] : []
	};
}

export function plushGlb(options: PlushOptions = {}): Buffer {
	const { colors = 'texture', tamper } = options;
	const { position, uv, color, index } = build(options);
	const [min, max] = [[0, 1, 2].map((k) => position.reduce((m, v, i) => (i % 3 === k ? Math.min(m, v) : m), Infinity)), [0, 1, 2].map((k) => position.reduce((m, v, i) => (i % 3 === k ? Math.max(m, v) : m), -Infinity))];

	const blocks: { data: Uint8Array; view: object }[] = [];
	const accessors: object[] = [];
	const add = (array: Float32Array | Uint32Array, type: string, target: number, more = {}) => {
		blocks.push({ data: new Uint8Array(array.buffer), view: { target } });
		accessors.push({ bufferView: blocks.length - 1, componentType: array instanceof Uint32Array ? 5125 : 5126, count: array.length / { SCALAR: 1, VEC2: 2, VEC3: 3 }[type]!, type, ...more });
		return accessors.length - 1;
	};
	const attributes: Record<string, number> = { POSITION: add(position, 'VEC3', 34962, { min, max }) };
	const json: Record<string, any> = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }] };
	const pbr: Record<string, unknown> = { metallicFactor: 0 };
	if (colors === 'vertex') attributes.COLOR_0 = add(color, 'VEC3', 34962);
	else if (colors === 'texture') attributes.TEXCOORD_0 = add(uv, 'VEC2', 34962);
	else pbr.baseColorFactor = [0.8, 0.1, 0.05, 1];
	const indices = add(index, 'SCALAR', 34963);
	if (colors === 'texture') {
		blocks.push({ data: texture(), view: {} });
		json.images = [{ mimeType: 'image/png', bufferView: blocks.length - 1 }];
		json.textures = [{ source: 0 }];
		pbr.baseColorTexture = { index: 0 };
	}
	json.meshes = [{ primitives: [{ attributes, indices, material: 0 }] }];
	json.materials = [{ pbrMetallicRoughness: pbr }];
	json.accessors = accessors;
	let size = 0;
	json.bufferViews = blocks.map(({ data, view }) => {
		const out = { buffer: 0, byteOffset: size, byteLength: data.length, ...view };
		size = (size + data.length + 3) & ~3;
		return out;
	});
	json.buffers = [{ byteLength: size }];
	tamper?.(json);
	const bin = Buffer.alloc(size);
	blocks.forEach(({ data }, i) => bin.set(data, json.bufferViews[i].byteOffset));
	return packGlb(json, bin);
}

export function packGlb(json: object, bin = Buffer.alloc(0)): Buffer {
	const text = Buffer.from(JSON.stringify(json));
	const padded = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
	const head = Buffer.alloc(20);
	head.write('glTF', 0);
	head.writeUInt32LE(2, 4);
	head.writeUInt32LE(20 + padded.length + 8 + bin.length, 8);
	head.writeUInt32LE(padded.length, 12);
	head.write('JSON', 16);
	const between = Buffer.alloc(8);
	between.writeUInt32LE(bin.length, 0);
	between.write('BIN\0', 4);
	return Buffer.concat([head, padded, between, bin]);
}
