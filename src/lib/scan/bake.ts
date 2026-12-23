import type { SmallMesh } from './glb';
import type { Skin, Soup, Wrap } from './soup';
import { PICTURE } from './unwrap';

export interface Pixels {
	width: number;
	height: number;
	data: Uint8ClampedArray<ArrayBuffer>;
}

/**
 * Paints the picture for the small mesh: for every pixel it looks up the colour of the nearest spot on the whole scan.
 * That works the same for any number of pictures, for coloured corners and for plain colours.
 */
export function bake(whole: Soup, flat: SmallMesh, onprogress: (done: number) => void = () => {}): Pixels {
	const data = new Uint8ClampedArray(PICTURE * PICTURE * 4);
	/** 2: inside a triangle; 1: just outside one. */
	const filled = new Uint8Array(PICTURE * PICTURE);
	const nearest = new Nearest(whole);
	const { position: p, uv, index } = flat;
	const color = new Float64Array(3);
	const clampTo = (v: number) => Math.min(PICTURE - 1, Math.max(0, v));
	for (let t = 0; t < index.length; t += 3) {
		if (t % 1536 === 0) onprogress(t / index.length);
		const a = index[t];
		const b = index[t + 1];
		const c = index[t + 2];
		const ax = uv[a * 2] * PICTURE;
		const ay = uv[a * 2 + 1] * PICTURE;
		const bx = uv[b * 2] * PICTURE;
		const by = uv[b * 2 + 1] * PICTURE;
		const cx = uv[c * 2] * PICTURE;
		const cy = uv[c * 2 + 1] * PICTURE;
		const twice = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
		if (Math.abs(twice) < 1e-6) continue;
		// How many pixels each corner is from the side across from it.
		const ha = Math.abs(twice) / Math.hypot(cx - bx, cy - by);
		const hb = Math.abs(twice) / Math.hypot(ax - cx, ay - cy);
		const hc = Math.abs(twice) / Math.hypot(bx - ax, by - ay);
		const [nx, ny, nz] = facing(p, a * 3, b * 3, c * 3);
		const x0 = clampTo(Math.floor(Math.min(ax, bx, cx) - 1.5));
		const x1 = clampTo(Math.ceil(Math.max(ax, bx, cx) + 1.5));
		const y0 = clampTo(Math.floor(Math.min(ay, by, cy) - 1.5));
		const y1 = clampTo(Math.ceil(Math.max(ay, by, cy) + 1.5));
		for (let y = y0; y <= y1; y++)
			for (let x = x0; x <= x1; x++) {
				const at = y * PICTURE + x;
				if (filled[at] === 2) continue;
				const px = x + 0.5;
				const py = y + 0.5;
				let u = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / twice;
				let v = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / twice;
				let w = 1 - u - v;
				const inside = u >= 0 && v >= 0 && w >= 0;
				if (!inside) {
					// A pixel further than the edge, so smoothing between pixels never reads an empty one.
					if (filled[at] || u * ha < -1.5 || v * hb < -1.5 || w * hc < -1.5) continue;
					u = Math.max(0, u);
					v = Math.max(0, v);
					w = Math.max(0, w);
					const sum = u + v + w;
					u /= sum;
					v /= sum;
					w /= sum;
				}
				filled[at] = inside ? 2 : 1;
				nearest.color(
					p[a * 3] * u + p[b * 3] * v + p[c * 3] * w,
					p[a * 3 + 1] * u + p[b * 3 + 1] * v + p[c * 3 + 1] * w,
					p[a * 3 + 2] * u + p[b * 3 + 2] * v + p[c * 3 + 2] * w,
					nx,
					ny,
					nz,
					color
				);
				for (let k = 0; k < 3; k++) data[at * 4 + k] = color[k];
			}
	}
	spread(data, filled);
	return { width: PICTURE, height: PICTURE, data };
}

/** Lets the edges run out into the empty space, and fills the rest with the average colour. */
function spread(data: Uint8ClampedArray, filled: Uint8Array) {
	const sum = [0, 0, 0];
	let edge: number[] = [];
	for (let i = 0; i < filled.length; i++)
		if (filled[i]) {
			for (let k = 0; k < 3; k++) sum[k] += data[i * 4 + k];
			edge.push(i);
		}
	const count = Math.max(1, edge.length);
	for (let round = 0; round < 6; round++) {
		const next: number[] = [];
		for (const i of edge)
			for (const j of [i - 1, i + 1, i - PICTURE, i + PICTURE]) {
				if (j < 0 || j >= filled.length || filled[j]) continue;
				filled[j] = 1;
				data.copyWithin(j * 4, i * 4, i * 4 + 3);
				next.push(j);
			}
		edge = next;
	}
	for (let i = 0; i < filled.length; i++) {
		if (!filled[i]) for (let k = 0; k < 3; k++) data[i * 4 + k] = sum[k] / count;
		data[i * 4 + 3] = 255;
	}
}

/** The way a triangle faces, longer for a bigger one. `a`, `b` and `c` are where the corners start in the list. */
function facing(p: Float32Array, a: number, b: number, c: number): [number, number, number] {
	const [ux, uy, uz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
	const [vx, vy, vz] = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
	return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
}

/** Screen colour (0 to 255) to light, and back. */
const LIGHT = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
export const toScreen = (light: number) => 255 * (light <= 0.0031308 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055);

/** Finds the nearest spot on a scan, with the triangles sorted into a grid of boxes. */
class Nearest {
	#soup: Soup;
	#min: number[];
	#cell: number;
	#dims: number[];
	/** Where each box's list starts in `#list`. */
	#starts: Uint32Array;
	#list: Uint32Array;

	constructor(soup: Soup) {
		this.#soup = soup;
		const { position: p, index } = soup;
		const min = [Infinity, Infinity, Infinity];
		const max = [-Infinity, -Infinity, -Infinity];
		for (let i = 0; i < p.length; i++) {
			min[i % 3] = Math.min(min[i % 3], p[i]);
			max[i % 3] = Math.max(max[i % 3], p[i]);
		}
		this.#min = min;
		const span = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2], 1e-6);
		// About as wide as a triangle or two, so each box along the surface holds a few.
		const cell = (this.#cell = span / Math.min(160, Math.max(8, Math.sqrt(index.length / 3 / 6))));
		this.#dims = max.map((m, k) => Math.floor((m - min[k]) / cell) + 1);
		const [w, h, d] = this.#dims;
		const starts = new Uint32Array(w * h * d + 1);
		const boxes = (visit: (box: number, t: number) => void) => {
			const lo = [0, 0, 0];
			const hi = [0, 0, 0];
			for (let t = 0; t < index.length; t += 3) {
				const a = index[t] * 3;
				const b = index[t + 1] * 3;
				const c = index[t + 2] * 3;
				for (let k = 0; k < 3; k++) {
					lo[k] = Math.floor((Math.min(p[a + k], p[b + k], p[c + k]) - min[k]) / cell);
					hi[k] = Math.floor((Math.max(p[a + k], p[b + k], p[c + k]) - min[k]) / cell);
				}
				for (let z = lo[2]; z <= hi[2]; z++) for (let y = lo[1]; y <= hi[1]; y++) for (let x = lo[0]; x <= hi[0]; x++) visit(x + w * (y + h * z), t);
			}
		};
		boxes((box) => starts[box + 1]++);
		for (let i = 1; i < starts.length; i++) starts[i] += starts[i - 1];
		const at = starts.slice();
		this.#list = new Uint32Array(starts[starts.length - 1]);
		boxes((box, t) => (this.#list[at[box]++] = t));
		this.#starts = starts;
	}

	/** The colour nearest to a point on a surface that faces (nx, ny, nz). */
	color(px: number, py: number, pz: number, nx: number, ny: number, nz: number, out: Float64Array) {
		const { position: p, index } = this.#soup;
		const w = this.#dims[0];
		const h = this.#dims[1];
		const d = this.#dims[2];
		const cell = this.#cell;
		const fx = (px - this.#min[0]) / cell;
		const fy = (py - this.#min[1]) / cell;
		const fz = (pz - this.#min[2]) / cell;
		const cx = clamp(Math.floor(fx), 0, w - 1);
		const cy = clamp(Math.floor(fy), 0, h - 1);
		const cz = clamp(Math.floor(fz), 0, d - 1);
		// How far the point is from the walls of its own box: nothing nearer than that can be in the next one.
		const wall = Math.max(0, Math.min(fx - cx, cx + 1 - fx, fy - cy, cy + 1 - fy, fz - cz, cz + 1 - fz)) * cell;
		// The nearest spot that faces the same way wins; on a thin ear the other side may be closer.
		let best = Infinity;
		let bestU = 0;
		let bestV = 0;
		let found = -1;
		let any = Infinity;
		let anyU = 0;
		let anyV = 0;
		let other = -1;
		const most = Math.max(w, h, d);
		for (let r = 0; r <= most; r++) {
			for (let z = Math.max(0, cz - r); z <= Math.min(d - 1, cz + r); z++)
				for (let y = Math.max(0, cy - r); y <= Math.min(h - 1, cy + r); y++) {
					// Only the shell: the boxes inside it have been looked at.
					const step = r === 0 || Math.abs(z - cz) === r || Math.abs(y - cy) === r ? 1 : 2 * r;
					for (let x = cx - r; x <= cx + r; x += step) {
						if (x < 0 || x >= w) continue;
						const box = x + w * (y + h * z);
						const end = this.#starts[box + 1];
						for (let i = this.#starts[box]; i < end; i++) {
							const t = this.#list[i];
							const a = index[t] * 3;
							const b = index[t + 1] * 3;
							const c = index[t + 2] * 3;
							const far = closest(px, py, pz, p, a, b, c);
							if (!(far < best)) continue; // also when a triangle without a surface gives no number
							const ux = p[b] - p[a];
							const uy = p[b + 1] - p[a + 1];
							const uz = p[b + 2] - p[a + 2];
							const vx = p[c] - p[a];
							const vy = p[c + 1] - p[a + 1];
							const vz = p[c + 2] - p[a + 2];
							if ((uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz >= 0) {
								best = far;
								bestU = hitU;
								bestV = hitV;
								found = t;
							} else if (far < any) {
								any = far;
								anyU = hitU;
								anyV = hitV;
								other = t;
							}
						}
					}
				}
			const seen = r * cell + wall;
			if (best <= seen * seen) break;
			// Nothing near faces the same way; what is close will have to do.
			if (other >= 0 && seen > 3 * Math.sqrt(any) + 2 * cell) break;
		}
		if (found >= 0) this.#read(found, bestU, bestV, out);
		else if (other >= 0) this.#read(other, anyU, anyV, out);
	}

	/** The colour of a triangle at weights u and v of its second and third corner. */
	#read(t: number, u: number, v: number, out: Float64Array) {
		const { uv, color, index, part, parts, skins } = this.#soup;
		const a = index[t];
		const b = index[t + 1];
		const c = index[t + 2];
		const w = 1 - u - v;
		const { skin, color: tint } = parts[part[t / 3]];
		if (skin >= 0) {
			look(skins[skin], uv[a * 2] * w + uv[b * 2] * u + uv[c * 2] * v, uv[a * 2 + 1] * w + uv[b * 2 + 1] * u + uv[c * 2 + 1] * v, out);
			if (!color && tint[0] === 1 && tint[1] === 1 && tint[2] === 1) return;
		} else out.fill(255);
		for (let k = 0; k < 3; k++) {
			let light = LIGHT[Math.round(out[k])] * tint[k];
			if (color) light *= LIGHT[Math.round(color[a * 3 + k] * w + color[b * 3 + k] * u + color[c * 3 + k] * v)];
			out[k] = toScreen(Math.min(1, light));
		}
	}
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** One spot of a picture, smoothed between its pixels. */
function look({ width, height, data, wrapU, wrapV }: Skin, u: number, v: number, out: Float64Array) {
	const x = u * width - 0.5;
	const y = v * height - 0.5;
	const x0 = Math.floor(x);
	const y0 = Math.floor(y);
	const fx = x - x0;
	const fy = y - y0;
	const l = wrapped(x0, width, wrapU);
	const r = wrapped(x0 + 1, width, wrapU);
	const t = wrapped(y0, height, wrapV) * width;
	const b = wrapped(y0 + 1, height, wrapV) * width;
	for (let k = 0; k < 3; k++) {
		const top = data[(t + l) * 4 + k] * (1 - fx) + data[(t + r) * 4 + k] * fx;
		out[k] = top * (1 - fy) + (data[(b + l) * 4 + k] * (1 - fx) + data[(b + r) * 4 + k] * fx) * fy;
	}
}
function wrapped(i: number, size: number, wrap: Wrap): number {
	if (wrap === 'clamp') return clamp(i, 0, size - 1);
	if (wrap === 'repeat') return ((i % size) + size) % size;
	const twice = ((i % (size * 2)) + size * 2) % (size * 2);
	return twice < size ? twice : size * 2 - 1 - twice;
}

/** Weights of the second and third corner at the spot `closest` found. Not returned, because it runs millions of times. */
let hitU = 0;
let hitV = 0;
/** Squared distance from a point to a triangle. After Ericson, Real-Time Collision Detection, 5.1.5. */
function closest(px: number, py: number, pz: number, p: Float32Array, a: number, b: number, c: number): number {
	const abx = p[b] - p[a];
	const aby = p[b + 1] - p[a + 1];
	const abz = p[b + 2] - p[a + 2];
	const acx = p[c] - p[a];
	const acy = p[c + 1] - p[a + 1];
	const acz = p[c + 2] - p[a + 2];
	const apx = px - p[a];
	const apy = py - p[a + 1];
	const apz = pz - p[a + 2];
	const d1 = abx * apx + aby * apy + abz * apz;
	const d2 = acx * apx + acy * apy + acz * apz;
	const d3 = abx * (apx - abx) + aby * (apy - aby) + abz * (apz - abz);
	const d4 = acx * (apx - abx) + acy * (apy - aby) + acz * (apz - abz);
	const d5 = abx * (apx - acx) + aby * (apy - acy) + abz * (apz - acz);
	const d6 = acx * (apx - acx) + acy * (apy - acy) + acz * (apz - acz);
	const va = d3 * d6 - d5 * d4;
	const vb = d5 * d2 - d1 * d6;
	const vc = d1 * d4 - d3 * d2;
	let u = 0;
	let v = 0;
	if (d1 <= 0 && d2 <= 0) {
		// the first corner
	} else if (d3 >= 0 && d4 <= d3) u = 1;
	else if (vc <= 0 && d1 >= 0 && d3 <= 0) u = d1 / (d1 - d3 || 1);
	else if (d6 >= 0 && d5 <= d6) v = 1;
	else if (vb <= 0 && d2 >= 0 && d6 <= 0) v = d2 / (d2 - d6 || 1);
	else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
		v = (d4 - d3) / (d4 - d3 + d5 - d6 || 1);
		u = 1 - v;
	} else {
		u = vb / (va + vb + vc);
		v = vc / (va + vb + vc);
	}
	hitU = u;
	hitV = v;
	const x = apx - abx * u - acx * v;
	const y = apy - aby * u - acy * v;
	const z = apz - abz * u - acz * v;
	return x * x + y * y + z * z;
}
