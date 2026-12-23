import type { SmallMesh } from './glb';

/** Lays the surface of a small mesh out flat, so one picture can be painted for it. */

/** Pixels along each side of the picture. */
export const PICTURE = 1024;
/** Pixels round each patch that nothing else uses, so neighbours don't bleed in when seen from afar. */
const EDGE = 3;

interface Box {
	/** Where the patch starts, and its size, in units of the mesh. */
	u: number;
	v: number;
	w: number;
	h: number;
	/** Where it went in the picture. */
	x: number;
	y: number;
}

export function unwrap(position: Float32Array, index: Uint32Array): SmallMesh {
	const { face, smooth } = normals(position, index);
	const { patch, axes } = patches(index, face);

	// Each patch is seen straight on along its axis; these are the two other axes.
	const U = [2, 0, 0];
	const V = [1, 2, 1];
	const boxes: Box[] = axes.map(() => ({ u: Infinity, v: Infinity, w: -Infinity, h: -Infinity, x: 0, y: 0 }));
	for (let i = 0; i < index.length; i++) {
		const p = patch[(i / 3) | 0];
		const u = position[index[i] * 3 + U[axes[p]]];
		const v = position[index[i] * 3 + V[axes[p]]];
		const b = boxes[p];
		b.u = Math.min(b.u, u);
		b.v = Math.min(b.v, v);
		b.w = Math.max(b.w, u);
		b.h = Math.max(b.h, v);
	}
	for (const b of boxes) [b.w, b.h] = [b.w - b.u, b.h - b.v];
	const scale = pack(boxes);

	// A corner shared by two patches becomes two corners.
	const from: number[] = [];
	const uv: number[] = [];
	const corners = new Uint16Array(index.length);
	const known = new Map<number, number>();
	for (let i = 0; i < index.length; i++) {
		const v = index[i];
		const p = patch[(i / 3) | 0];
		const key = v * axes.length + p;
		let to = known.get(key);
		if (to === undefined) {
			to = from.push(v) - 1;
			known.set(key, to);
			const b = boxes[p];
			uv.push((b.x + EDGE + (position[v * 3 + U[axes[p]]] - b.u) * scale) / PICTURE, (b.y + EDGE + (position[v * 3 + V[axes[p]]] - b.v) * scale) / PICTURE);
		}
		corners[i] = to;
	}
	const out: SmallMesh = { position: new Float32Array(from.length * 3), normal: new Int8Array(from.length * 3), uv: new Float32Array(uv), index: corners };
	from.forEach((v, i) => {
		for (let k = 0; k < 3; k++) {
			out.position[i * 3 + k] = position[v * 3 + k];
			out.normal[i * 3 + k] = Math.round(smooth[v * 3 + k] * 127);
		}
	});
	return out;
}

/** Which way each triangle faces, and each corner on average. */
function normals(p: Float32Array, index: Uint32Array) {
	const face = new Float32Array(index.length);
	const smooth = new Float32Array(p.length);
	for (let t = 0; t < index.length; t += 3) {
		const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
		const [ux, uy, uz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
		const [vx, vy, vz] = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
		const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
		const long = Math.hypot(n[0], n[1], n[2]) || 1;
		for (let k = 0; k < 3; k++) {
			face[t + k] = n[k] / long;
			// Not made equally long first, so bigger triangles count for more.
			smooth[a + k] += n[k];
			smooth[b + k] += n[k];
			smooth[c + k] += n[k];
		}
	}
	for (let i = 0; i < smooth.length; i += 3) {
		const long = Math.hypot(smooth[i], smooth[i + 1], smooth[i + 2]) || 1;
		for (let k = 0; k < 3; k++) smooth[i + k] /= long;
	}
	return { face, smooth };
}

/** Groups neighbouring triangles that face the same of six ways. */
function patches(index: Uint32Array, face: Float32Array) {
	const triangles = index.length / 3;
	const beside = new Int32Array(index.length).fill(-1);
	const edges = new Map<number, number>();
	for (let i = 0; i < index.length; i++) {
		const a = index[i];
		const b = index[i % 3 === 2 ? i - 2 : i + 1];
		const key = Math.min(a, b) * 2 ** 26 + Math.max(a, b);
		const other = edges.get(key);
		if (other === undefined) edges.set(key, i);
		else if (beside[other] < 0) {
			beside[other] = (i / 3) | 0;
			beside[i] = (other / 3) | 0;
		}
	}
	/** How squarely a triangle faces way 0 to 5: along x, against x, along y and so on. */
	const facing = (t: number, way: number) => face[t * 3 + (way >> 1)] * (way & 1 ? -1 : 1);
	const way = new Uint8Array(triangles);
	for (let t = 0; t < triangles; t++) for (let w = 1; w < 6; w++) if (facing(t, w) > facing(t, way[t])) way[t] = w;
	// Bumps make ragged edges and lone triangles. Joining the neighbours, where that hardly stretches the picture,
	// gives fewer and larger patches.
	const wayOf = (t: number) => (t < 0 ? -1 : way[t]);
	for (let round = 0; round < 6; round++)
		for (let t = 0; t < triangles; t++) {
			const [a, b, c] = [wayOf(beside[t * 3]), wayOf(beside[t * 3 + 1]), wayOf(beside[t * 3 + 2])];
			const most = a === b || a === c ? a : b === c ? b : -1;
			if (most >= 0 && most !== way[t] && facing(t, most) > 0.4) way[t] = most;
		}
	const patch = new Int32Array(triangles).fill(-1);
	const axes: number[] = [];
	const todo: number[] = [];
	for (let first = 0; first < triangles; first++) {
		if (patch[first] >= 0) continue;
		const n = axes.push(way[first] >> 1) - 1;
		patch[first] = n;
		todo.push(first);
		while (todo.length) {
			const t = todo.pop()!;
			for (let k = 0; k < 3; k++) {
				const next = beside[t * 3 + k];
				if (next < 0 || patch[next] >= 0 || way[next] !== way[t]) continue;
				patch[next] = n;
				todo.push(next);
			}
		}
	}
	return { patch, axes };
}

/** Puts the patches in rows, as large as fits the picture. Sets x and y, and gives pixels per unit. */
function pack(boxes: Box[]): number {
	const order = [...boxes].sort((a, b) => b.h - a.h);
	const fits = (scale: number): boolean => {
		let [x, y, row] = [0, 0, 0];
		for (const b of order) {
			const [w, h] = [Math.ceil(b.w * scale) + EDGE * 2, Math.ceil(b.h * scale) + EDGE * 2];
			if (x + w > PICTURE) [x, y, row] = [0, y + row, 0];
			if (w > PICTURE || y + h > PICTURE) return false;
			b.x = x;
			b.y = y;
			x += w;
			row = Math.max(row, h);
		}
		return true;
	};
	let [low, high] = [0, PICTURE * 16];
	for (let i = 0; i < 30; i++) {
		const middle = (low + high) / 2;
		if (fits(middle)) low = middle;
		else high = middle;
	}
	fits(low);
	return low;
}
