import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { bake, type Pixels } from './bake';
import { crop, dropLoose, tidy, weld } from './crop';
import { MAX_TRIANGLES, type SmallMesh } from './glb';
import { boundsOf, turned, type Soup, type Stand } from './soup';
import { unwrap } from './unwrap';

/**
 * Makes a scan small enough for the room: stands it up, cuts the table away, drops loose bits, brings it down to a
 * few thousand triangles and paints one picture for them. Everything here is plain numbers, so it can run in a worker.
 */

export interface Shrunk {
	mesh: SmallMesh;
	picture: Pixels;
	/** Radius of its footprint when it is 1 tall. */
	half: number;
	/** Before and after, for the curious. */
	triangles: [before: number, after: number];
}
/** Everything was cut away. */
export class NothingLeft extends Error {}

export type Step = 'cutting' | 'smoothing' | 'painting';

export async function shrink(soup: Soup, stand: Stand, onstep: (step: Step, done: number) => void = () => {}): Promise<Shrunk> {
	onstep('cutting', 0);
	const before = soup.index.length / 3;
	const cropped = crop({ ...soup, position: turned(soup.position, stand.turn) }, stand);
	if (!cropped.index.length) throw new NothingLeft();
	onstep('cutting', 0.5);
	const whole = tidy(dropLoose(cropped));
	normalise(whole.position);

	onstep('smoothing', 0);
	const { position, index } = await simplify(whole.position, whole.index, MAX_TRIANGLES);
	if (!index.length) throw new NothingLeft();
	onstep('painting', 0);
	const flat = unwrap(position, index);
	const picture = bake(whole, flat, (done) => onstep('painting', done));
	// Simplifying may have taken off the very tip.
	normalise(flat.position);
	const { min, max } = boundsOf(flat.position);
	return { mesh: flat, picture, half: Math.max(max[0] - min[0], max[2] - min[2]) / 2, triangles: [before, index.length / 3] };
}

/** 1 tall, standing on y = 0, round the middle. Changes the list itself. */
export function normalise(position: Float32Array) {
	const { min, max } = boundsOf(position);
	const k = 1 / Math.max(max[1] - min[1], 1e-9);
	const from = [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2];
	for (let i = 0; i < position.length; i++) position[i] = (position[i] - from[i % 3]) * k;
}

/**
 * Works on the bare shape, without texture seams: a scan's texture is cut into thousands of scraps, and keeping
 * every seam would leave far too many triangles. The picture is painted afresh for the new shape afterwards.
 */
export async function simplify(position: Float32Array, index: Uint32Array, most: number): Promise<{ position: Float32Array; index: Uint32Array }> {
	const welded = weld(position);
	const full = new Uint32Array(index.length);
	let n = 0;
	for (let t = 0; t < index.length; t += 3) {
		const [a, b, c] = [welded.to[index[t]], welded.to[index[t + 1]], welded.to[index[t + 2]]];
		if (a === b || b === c || a === c) continue;
		full[n++] = a;
		full[n++] = b;
		full[n++] = c;
	}
	let next = full.slice(0, n);
	if (n > most * 3) {
		await MeshoptSimplifier.ready;
		// The error may grow as far as it takes: the number of triangles is what counts.
		[next] = MeshoptSimplifier.simplify(full.subarray(0, n), welded.position, 3, most * 3, 1);
		// Very torn scans can't be followed that far; this goes by shape alone.
		if (next.length > most * 3) [next] = MeshoptSimplifier.simplifySloppy(full.subarray(0, n), welded.position, 3, null, most * 3, 1);
	}
	return { position: welded.position, index: next };
}
