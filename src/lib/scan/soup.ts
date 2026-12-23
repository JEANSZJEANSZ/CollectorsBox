/** A scan as it came in: every mesh of the file in one list of triangles, with what is needed to colour them. */
export interface Soup {
	/** x, y, z of every corner, in the units of the file. */
	position: Float32Array;
	/** u, v from the top left; zeros where there is no picture. */
	uv: Float32Array;
	/** Red, green, blue of every corner as screen colours, when the file colours its corners. */
	color: Uint8Array | null;
	index: Uint32Array;
	/** Which of `parts` each triangle belongs to. */
	part: Uint16Array;
	parts: Part[];
	skins: Skin[];
}
export interface Part {
	/** Which picture it wears, or -1 for none. */
	skin: number;
	/** Multiplied with the picture, as light (not screen) values. */
	color: [number, number, number];
}
export type Wrap = 'repeat' | 'mirror' | 'clamp';
/** A picture as plain pixels, so a worker can read it. */
export interface Skin {
	width: number;
	height: number;
	data: Uint8ClampedArray<ArrayBuffer>;
	wrapU: Wrap;
	wrapV: Wrap;
}

export type Quat = [x: number, y: number, z: number, w: number];

/** What the person chose: which way is up, and what doesn't belong to it. */
export interface Stand {
	/** Stands it upright. */
	turn: Quat;
	/** Everything below this height is cut away. In the turned model's own units, like the ring. */
	cut: number;
	/** Everything outside this upright cylinder is cut away; null keeps everything. */
	ring: { x: number; z: number; r: number } | null;
}

/** Turned copies of the points. */
export function turned(position: Float32Array, [x, y, z, w]: Quat): Float32Array<ArrayBuffer> {
	const out = new Float32Array(position.length);
	// The rotation matrix, row by row.
	const [a, b, c] = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)];
	const [d, e, f] = [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)];
	const [g, h, i] = [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
	for (let n = 0; n < position.length; n += 3) {
		const px = position[n];
		const py = position[n + 1];
		const pz = position[n + 2];
		out[n] = a * px + b * py + c * pz;
		out[n + 1] = d * px + e * py + f * pz;
		out[n + 2] = g * px + h * py + i * pz;
	}
	return out;
}

/** Turning by `q` first and then by `p`. */
export function combine(q: Quat, p: Quat): Quat {
	const [ax, ay, az, aw] = p;
	const [bx, by, bz, bw] = q;
	const out = [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
	const long = Math.hypot(...out);
	return out.map((n) => n / long) as Quat;
}
/** A turn round a level axis; the length of (x, z) is the angle in radians. */
export function tip(x: number, z: number): Quat {
	const angle = Math.hypot(x, z);
	const k = angle < 1e-9 ? 0 : Math.sin(angle / 2) / angle;
	return [x * k, 0, z * k, Math.cos(angle / 2)];
}

export interface Bounds {
	min: [number, number, number];
	max: [number, number, number];
}
export function boundsOf(position: ArrayLike<number>): Bounds {
	const min: Bounds['min'] = [Infinity, Infinity, Infinity];
	const max: Bounds['max'] = [-Infinity, -Infinity, -Infinity];
	for (let i = 0; i < position.length; i++) {
		const k = i % 3;
		if (position[i] < min[k]) min[k] = position[i];
		if (position[i] > max[k]) max[k] = position[i];
	}
	return { min, max };
}

/** The middle of most of what stands above `cut`: the thing itself, not a cup beside it. */
export function middleAbove(position: Float32Array, cut: number): { x: number; z: number } | null {
	const xs: number[] = [];
	const zs: number[] = [];
	const step = Math.max(1, Math.floor(position.length / 3 / 20_000)) * 3;
	for (let i = 0; i < position.length; i += step)
		if (position[i + 1] > cut) {
			xs.push(position[i]);
			zs.push(position[i + 2]);
		}
	if (!xs.length) return null;
	const median = (list: number[]) => list.sort((a, b) => a - b)[list.length >> 1];
	return { x: median(xs), z: median(zs) };
}
