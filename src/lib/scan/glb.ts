/**
 * GLB files, as bytes: checking one from anywhere, and writing and reading the one kind the room keeps.
 * No three.js here, so the server can use it too.
 */

const MAGIC = 0x46546c67; // glTF
const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;

export const isGlb = (bytes: Uint8Array): boolean => bytes.length >= 4 && new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true) === MAGIC;

export interface Glb {
	json: Record<string, unknown>;
	bin: Uint8Array | null;
}

/** Opens a GLB 2 file, or says what is wrong with it. Doesn't look at the model itself. */
export function parseGlb(bytes: Uint8Array): Glb {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	if (bytes.length < 20 || !isGlb(bytes)) throw new Error('not a GLB file');
	if (view.getUint32(4, true) !== 2) throw new Error('not GLB version 2');
	if (view.getUint32(8, true) !== bytes.length) throw new Error('the length is wrong');
	let json: unknown;
	let bin: Uint8Array | null = null;
	for (let at = 12, n = 0; at < bytes.length; n++) {
		if (at + 8 > bytes.length) throw new Error('a chunk is cut off');
		const [length, type] = [view.getUint32(at, true), view.getUint32(at + 4, true)];
		const data = bytes.subarray(at + 8, at + 8 + length);
		if (data.length !== length) throw new Error('a chunk is cut off');
		if ((n === 0) !== (type === JSON_CHUNK)) throw new Error('the JSON has to come first, once');
		if (n === 0) {
			try {
				json = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data));
			} catch {
				throw new Error('the JSON is broken');
			}
		} else if (n === 1 && type === BIN_CHUNK) bin = data;
		at += 8 + length;
	}
	if (typeof json !== 'object' || json === null || Array.isArray(json)) throw new Error('the JSON is not an object');
	const { asset } = json as { asset?: { version?: unknown } };
	if (typeof asset?.version !== 'string' || !asset.version.startsWith('2.')) throw new Error('not glTF 2');
	return { json: json as Record<string, unknown>, bin };
}

/** Every address a file mentions, wherever an extension may have hidden it. */
export function uris(json: unknown): string[] {
	const out: string[] = [];
	const todo: unknown[] = [json]; // a list, not recursion: files can be nested deeper than the stack
	while (todo.length) {
		const next = todo.pop();
		if (typeof next !== 'object' || next === null) continue;
		for (const [key, value] of Object.entries(next)) {
			if (key.toLowerCase() === 'uri') out.push(String(value));
			else todo.push(value);
		}
	}
	return out;
}

// ---- the one kind of file the room keeps ----

/** One mesh, 1 unit tall, standing on y = 0 round the middle, with one picture. */
export interface SmallMesh {
	/** x, y, z. */
	position: Float32Array;
	/** x, y, z, each -127 to 127. */
	normal: Int8Array;
	/** u, v from the top left, 0 to 1. */
	uv: Float32Array;
	index: Uint16Array;
}
export interface SmallScan extends SmallMesh {
	/** A WebP picture. */
	picture: Uint8Array<ArrayBuffer>;
}

export const MAX_TRIANGLES = 15_000;
/** Every triangle may have its own three corners where the texture is cut. */
const MAX_VERTICES = MAX_TRIANGLES * 3;

const USHORT = 5123;
const BYTE = 5120;
const pad = (n: number) => (n + 3) & ~3;

export function writeScan({ position, normal, uv, index, picture }: SmallScan): Uint8Array<ArrayBuffer> {
	const count = position.length / 3;
	const min = [Infinity, Infinity, Infinity];
	const max = [-Infinity, -Infinity, -Infinity];
	for (let i = 0; i < position.length; i++) {
		min[i % 3] = Math.min(min[i % 3], position[i]);
		max[i % 3] = Math.max(max[i % 3], position[i]);
	}
	const span = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) || 1;
	// Whole numbers take half the space of floats, and are far finer than the eye at this size.
	const places = new Uint16Array(count * 4);
	const ways = new Int8Array(count * 4);
	const spots = new Uint16Array(count * 2);
	for (let i = 0; i < count; i++) {
		for (let k = 0; k < 3; k++) {
			places[i * 4 + k] = Math.round(((position[i * 3 + k] - min[k]) / span) * 65535);
			ways[i * 4 + k] = normal[i * 3 + k];
		}
		for (let k = 0; k < 2; k++) spots[i * 2 + k] = Math.round(Math.min(1, Math.max(0, uv[i * 2 + k])) * 65535);
	}
	const blocks = [places, ways, spots, index, picture];
	const starts: number[] = [];
	let size = 0;
	for (const b of blocks) {
		starts.push(size);
		size = pad(size + b.byteLength);
	}
	const top = [0, 1, 2].map((k) => Math.round(((max[k] - min[k]) / span) * 65535));
	const json = {
		asset: { version: '2.0', generator: "Collector's Box" },
		extensionsUsed: ['KHR_mesh_quantization', 'EXT_texture_webp'],
		extensionsRequired: ['KHR_mesh_quantization', 'EXT_texture_webp'],
		scene: 0,
		scenes: [{ nodes: [0] }],
		nodes: [{ mesh: 0, scale: [span, span, span], translation: min }],
		meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] }],
		materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 1 }, doubleSided: true }],
		textures: [{ sampler: 0, extensions: { EXT_texture_webp: { source: 0 } } }],
		samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
		images: [{ mimeType: 'image/webp', bufferView: 4 }],
		accessors: [
			{ bufferView: 0, componentType: USHORT, normalized: true, count, type: 'VEC3', min: [0, 0, 0], max: top },
			{ bufferView: 1, componentType: BYTE, normalized: true, count, type: 'VEC3' },
			{ bufferView: 2, componentType: USHORT, normalized: true, count, type: 'VEC2' },
			{ bufferView: 3, componentType: USHORT, count: index.length, type: 'SCALAR' }
		],
		bufferViews: blocks.map((b, i) => ({
			buffer: 0,
			byteOffset: starts[i],
			byteLength: b.byteLength,
			...(i < 3 ? { byteStride: [8, 4, 4][i], target: 34962 } : i === 3 ? { target: 34963 } : {})
		})),
		buffers: [{ byteLength: size }]
	};
	const text = new TextEncoder().encode(JSON.stringify(json));
	const textSize = pad(text.length);
	const out = new Uint8Array(12 + 8 + textSize + 8 + size);
	const view = new DataView(out.buffer);
	[MAGIC, 2, out.length, textSize, JSON_CHUNK].forEach((n, i) => view.setUint32(i * 4, n, true));
	out.fill(0x20, 20, 20 + textSize);
	out.set(text, 20);
	view.setUint32(20 + textSize, size, true);
	view.setUint32(24 + textSize, BIN_CHUNK, true);
	blocks.forEach((b, i) => out.set(new Uint8Array(b.buffer, b.byteOffset, b.byteLength), 28 + textSize + starts[i]));
	return out;
}

/**
 * Reads what `writeScan` wrote, and nothing else: a friend's file is not to be trusted with more
 * triangles, addresses or tricks than this room would ever make itself.
 */
export function readScan(bytes: Uint8Array): SmallScan {
	const { json, bin } = parseGlb(bytes);
	// Every step is checked below; a missing one throws, which is just as good.
	const g = json as {
		nodes: { scale: number[]; translation: number[] }[];
		accessors: { bufferView: number; componentType: number; count: number }[];
		bufferViews: { byteOffset: number; byteLength: number; byteStride?: number }[];
	};
	if (!bin) throw new Error('no data');
	const count = g.accessors[0].count;
	const corners = g.accessors[3].count;
	const whole = (n: number, max: number) => Number.isInteger(n) && n > 0 && n <= max;
	if (!whole(count, MAX_VERTICES) || !whole(corners, MAX_TRIANGLES * 3) || corners % 3) throw new Error('too big');
	const part = (i: number, componentType: number | null, byteLength: number | null): ArrayBuffer => {
		const view = g.bufferViews[i];
		if (componentType !== null && (g.accessors[i].componentType !== componentType || g.accessors[i].bufferView !== i)) throw new Error('not one of ours');
		if (byteLength !== null && view.byteLength !== byteLength) throw new Error('not one of ours');
		const from = bin.subarray(view.byteOffset, view.byteOffset + view.byteLength);
		if (from.length !== view.byteLength) throw new Error('cut off');
		return new Uint8Array(from).buffer; // a copy, so it starts at 0
	};
	const places = new Uint16Array(part(0, USHORT, count * 8));
	const ways = new Int8Array(part(1, BYTE, count * 4));
	const spots = new Uint16Array(part(2, USHORT, count * 4));
	const index = new Uint16Array(part(3, USHORT, corners * 2));
	const [{ scale, translation }] = g.nodes;
	if (![scale[0], ...translation.slice(0, 3)].every((n) => Number.isFinite(n) && Math.abs(n) <= 32)) throw new Error('not one of ours');
	for (const i of index) if (i >= count) throw new Error('broken triangles');
	const position = new Float32Array(count * 3);
	const normal = new Int8Array(count * 3);
	const uv = new Float32Array(count * 2);
	for (let i = 0; i < count; i++) {
		for (let k = 0; k < 3; k++) {
			position[i * 3 + k] = (places[i * 4 + k] / 65535) * scale[0] + translation[k];
			normal[i * 3 + k] = ways[i * 4 + k];
		}
		for (let k = 0; k < 2; k++) uv[i * 2 + k] = spots[i * 2 + k] / 65535;
	}
	return { position, normal, uv, index, picture: new Uint8Array(part(4, null, null)) };
}
