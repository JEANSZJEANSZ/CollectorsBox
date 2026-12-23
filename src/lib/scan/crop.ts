import { boundsOf, type Soup, type Stand } from './soup';

/** Taking away what isn't the thing itself: the table, a cup beside it, crumbs in the air. */

/** Sides of the shape that stands in for the round trim. */
const SIDES = 32;

/** Cuts straight through triangles, so the edge is clean however coarse the scan is. */
export function crop(soup: Soup, { cut, ring }: Pick<Stand, 'cut' | 'ring'>): Soup {
	let out = slice(soup, 0, 1, 0, cut);
	if (ring)
		for (let i = 0; i < SIDES; i++) {
			const q = (i / SIDES) * Math.PI * 2;
			const [x, z] = [-Math.cos(q), -Math.sin(q)];
			out = slice(out, x, 0, z, x * ring.x + z * ring.z - ring.r);
		}
	return out;
}

/** Keeps the side of a plane where x·nx + y·ny + z·nz is at least `from`. */
function slice(soup: Soup, nx: number, ny: number, nz: number, from: number): Soup {
	const { position, uv, color, index, part } = soup;
	const count = position.length / 3;
	const side = new Float32Array(count);
	for (let i = 0; i < count; i++) side[i] = position[i * 3] * nx + position[i * 3 + 1] * ny + position[i * 3 + 2] * nz - from;
	let kept = 0;
	let crossing = 0;
	for (let t = 0; t < index.length; t += 3) {
		const n = +(side[index[t]] >= 0) + +(side[index[t + 1]] >= 0) + +(side[index[t + 2]] >= 0);
		if (n === 3) kept++;
		else if (n) crossing++;
	}
	if (kept === index.length / 3) return soup;

	const newIndex = new Uint32Array((kept + crossing * 2) * 3);
	const newPart = new Uint16Array(kept + crossing * 2);
	const [morePosition, moreUv, moreColor]: number[][] = [[], [], []];
	let vertices = count;
	const cuts = new Map<number, number>();
	/** The new corner where an edge crosses the plane, shared by both of its triangles. */
	const between = (a: number, b: number): number => {
		if (a > b) [a, b] = [b, a];
		const key = a * count + b;
		const known = cuts.get(key);
		if (known !== undefined) return known;
		const k = side[a] / (side[a] - side[b]);
		const mix = (list: ArrayLike<number>, size: number, to: number[]) => {
			for (let i = 0; i < size; i++) to.push(list[a * size + i] + (list[b * size + i] - list[a * size + i]) * k);
		};
		mix(position, 3, morePosition);
		mix(uv, 2, moreUv);
		if (color) mix(color, 3, moreColor);
		cuts.set(key, vertices);
		return vertices++;
	};
	let n = 0;
	const add = (a: number, b: number, c: number, t: number) => {
		newIndex[n * 3] = a;
		newIndex[n * 3 + 1] = b;
		newIndex[n * 3 + 2] = c;
		newPart[n++] = part[t / 3];
	};
	for (let t = 0; t < index.length; t += 3) {
		const a = index[t];
		const b = index[t + 1];
		const c = index[t + 2];
		const ia = side[a] >= 0;
		const ib = side[b] >= 0;
		const ic = side[c] >= 0;
		if (ia && ib && ic) add(a, b, c, t);
		else if (ia || ib || ic) {
			// Turn it so that the odd one out comes first.
			const [p, q, r] = ia !== ib && ia !== ic ? [a, b, c] : ib !== ia && ib !== ic ? [b, c, a] : [c, a, b];
			const [pq, pr] = [between(p, q), between(p, r)];
			if (side[p] >= 0) add(p, pq, pr, t);
			else {
				add(pq, q, r, t);
				add(pq, r, pr, t);
			}
		}
	}
	return {
		...soup,
		position: join(position, morePosition),
		uv: join(uv, moreUv),
		color: color && join(color, moreColor),
		index: newIndex.subarray(0, n * 3),
		part: newPart.subarray(0, n)
	};
}

type List = Float32Array | Uint8Array;
const like = <T extends List>(list: T, length: number): T => new (list.constructor as new (n: number) => T)(length);

function join<T extends List>(list: T, more: number[]): T {
	const out = like(list, list.length + more.length);
	out.set(list);
	out.set(more, list.length);
	return out;
}

/** Leaves out corners that no triangle uses any more. */
export function tidy(soup: Soup): Soup {
	const count = soup.position.length / 3;
	const to = new Uint32Array(count).fill(0xffffffff);
	const index = new Uint32Array(soup.index.length);
	const from = new Uint32Array(count);
	let n = 0;
	for (let i = 0; i < index.length; i++) {
		const v = soup.index[i];
		if (to[v] === 0xffffffff) {
			from[n] = v;
			to[v] = n++;
		}
		index[i] = to[v];
	}
	const pick = <T extends List>(list: T, size: number): T => {
		const out = like(list, n * size);
		for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) out[i * size + k] = list[from[i] * size + k];
		return out;
	};
	return { ...soup, position: pick(soup.position, 3), uv: pick(soup.uv, 2), color: soup.color && pick(soup.color, 3), index };
}

/** Gives corners in the same place the same number. Textures split a surface along their seams; this closes it again. */
export function weld(position: Float32Array): { to: Uint32Array; count: number; position: Float32Array } {
	const { min, max } = boundsOf(position);
	const fine = 1e5 / Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2], 1e-9);
	const count = position.length / 3;
	const size = 2 ** Math.ceil(Math.log2(count * 2 + 1));
	const table = new Int32Array(size).fill(-1);
	const to = new Uint32Array(count);
	const grid = new Int32Array(count * 3);
	const out = new Float32Array(position.length);
	let n = 0;
	for (let i = 0; i < count; i++) {
		const x = Math.round((position[i * 3] - min[0]) * fine);
		const y = Math.round((position[i * 3 + 1] - min[1]) * fine);
		const z = Math.round((position[i * 3 + 2] - min[2]) * fine);
		let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (size - 1);
		for (;;) {
			const at = table[h];
			if (at < 0) {
				table[h] = n;
				grid[n * 3] = x;
				grid[n * 3 + 1] = y;
				grid[n * 3 + 2] = z;
				for (let k = 0; k < 3; k++) out[n * 3 + k] = position[i * 3 + k];
				to[i] = n++;
				break;
			}
			if (grid[at * 3] === x && grid[at * 3 + 1] === y && grid[at * 3 + 2] === z) {
				to[i] = at;
				break;
			}
			h = (h + 1) & (size - 1);
		}
	}
	return { to, count: n, position: out.slice(0, n * 3) };
}

/** Pieces smaller than this share of the main one may be crumbs. */
const CRUMB = 0.01;
/** And they only are when they float at least about this far from it, compared to the size of everything. */
const GAP = 0.02;

/** Drops tiny bits that float clear of the thing itself. Anything that touches it stays: it may be a button or an eye. */
export function dropLoose(soup: Soup): Soup {
	const { position, index } = soup;
	const { to, count } = weld(position);
	const parent = new Uint32Array(count);
	for (let i = 0; i < count; i++) parent[i] = i;
	const root = (i: number) => {
		while (parent[i] !== i) i = parent[i] = parent[parent[i]];
		return i;
	};
	for (let t = 0; t < index.length; t += 3) {
		const a = root(to[index[t]]);
		parent[root(to[index[t + 1]])] = a;
		parent[root(to[index[t + 2]])] = a;
	}
	const area = new Float64Array(count);
	let total = 0;
	for (let t = 0; t < index.length; t += 3) {
		const size = areaOf(position, index[t] * 3, index[t + 1] * 3, index[t + 2] * 3);
		area[root(to[index[t]])] += size;
		total += size;
	}
	let main = 0;
	for (let i = 1; i < count; i++) if (area[i] > area[main]) main = i;
	// Without one clear thing there is nothing to be loose from.
	if (area[main] < total / 4) return soup;

	// Marks the space round everything big enough to stay, then looks which small pieces reach into it.
	const { min, max } = boundsOf(position);
	const cell = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) * GAP || 1;
	const dims = [0, 1, 2].map((k) => Math.floor((max[k] - min[k]) / cell) + 3);
	const near = new Uint8Array(dims[0] * dims[1] * dims[2]);
	const row = dims[0];
	const layer = dims[0] * dims[1];
	/** Goes over a triangle in steps no longer than a cell. */
	const across = (t: number, visit: (at: number) => void) => {
		const p = position;
		const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
		let long = 0;
		for (let k = 0; k < 3; k++) long = Math.max(long, Math.abs(p[a + k] - p[b + k]), Math.abs(p[b + k] - p[c + k]), Math.abs(p[c + k] - p[a + k]));
		const n = Math.max(1, Math.ceil(long / cell));
		for (let i = 0; i <= n; i++)
			for (let j = 0; j <= n - i; j++) {
				const [u, v, w] = [i / n, j / n, (n - i - j) / n];
				const at = (k: number) => Math.floor((p[a + k] * u + p[b + k] * v + p[c + k] * w - min[k]) / cell) + 1;
				visit(at(0) + row * at(1) + layer * at(2));
			}
	};
	const big = (r: number) => area[r] > area[main] * CRUMB;
	for (let t = 0; t < index.length; t += 3)
		if (big(root(to[index[t]])))
			across(t, (at) => {
				if (near[at] === 2) return;
				near[at] = 2;
				for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) near[at + x + row * y + layer * z] ||= 1;
			});
	const stays = new Uint8Array(count);
	for (let t = 0; t < index.length; t += 3) {
		const r = root(to[index[t]]);
		if (stays[r]) continue;
		if (big(r)) stays[r] = 1;
		else across(t, (at) => void (near[at] && (stays[r] = 1)));
	}
	const newIndex = new Uint32Array(index.length);
	const part = new Uint16Array(soup.part.length);
	let n = 0;
	for (let t = 0; t < index.length; t += 3) {
		if (!stays[root(to[index[t]])]) continue;
		for (let k = 0; k < 3; k++) newIndex[n * 3 + k] = index[t + k];
		part[n++] = soup.part[t / 3];
	}
	return { ...soup, index: newIndex.subarray(0, n * 3), part: part.subarray(0, n) };
}

/** `a`, `b` and `c` are where the corners start in the list. */
function areaOf(p: Float32Array, a: number, b: number, c: number): number {
	const [ux, uy, uz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
	const [vx, vy, vz] = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
	const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
	return Math.sqrt(x * x + y * y + z * z) / 2;
}
