import * as THREE from 'three';
import type { WallSide } from '#lib/shared/decor';
import { WALL_AREAS } from './wall';

/**
 * The roller's shape and the sums that move it. It lies flat against a wall that faces +z:
 * the sleeve runs along x, and the handle hangs down.
 */

/** Middle of the sleeve to the outside of its fluff, in cm. */
export const SLEEVE_RADIUS = 3.1;

/** Same number for the same spot, so the fluff is the same every time. */
function noise(a: number, b: number): number {
	const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
	return n - Math.floor(n);
}

/** A fluffy tube, closed at both ends. Vertex colours shade the tufts, so you can see it spin. */
export function sleeveShape(length: number): THREE.BufferGeometry {
	const round = 44;
	const along = Math.max(10, Math.round(length * 1.6));
	const shape = new THREE.CylinderGeometry(SLEEVE_RADIUS, SLEEVE_RADIUS, length, round, along, false);
	const pos = shape.attributes.position;
	const color = new Float32Array(pos.count * 3);
	const side = (round + 1) * (along + 1); // the two flat ends come after these
	for (let i = 0; i < pos.count; i++) {
		let shade = 0.72;
		if (i < side) {
			const row = Math.floor(i / (round + 1));
			const tuft = noise((i % (round + 1)) % round, row); // the last column is the first one again
			const fromEnd = Math.min(row, along - row) * (length / along);
			const soft = Math.min(1, 0.86 + fromEnd * 0.14); // ends rounded off by the fluff
			const r = soft * (0.94 + tuft * 0.09);
			pos.setXYZ(i, pos.getX(i) * r, pos.getY(i), pos.getZ(i) * r);
			shade = 0.8 + tuft * 0.2;
		} else {
			pos.setXYZ(i, pos.getX(i) * 0.86, pos.getY(i), pos.getZ(i) * 0.86);
		}
		color.fill(shade, i * 3, i * 3 + 3);
	}
	shape.setAttribute('color', new THREE.BufferAttribute(color, 3));
	shape.rotateZ(Math.PI / 2);
	shape.computeVertexNormals();
	return shape;
}

/** Bent wire from one end of the sleeve round to the top of the handle. */
export function wireShape(length: number): THREE.BufferGeometry {
	const out = length / 2 + 2.4;
	const corners = [
		[length / 2 - 0.5, 0, 0],
		[out, 0, 0],
		[out, -6.5, 1],
		[0, -9, 2.4],
		[0, -14, 3.6]
	].map((c) => new THREE.Vector3(...c));
	const path = new THREE.CurvePath<THREE.Vector3>();
	let from = corners[0];
	for (let i = 1; i < corners.length - 1; i++) {
		const bend = 1.6;
		const before = corners[i].clone().lerp(corners[i - 1], Math.min(0.5, bend / corners[i].distanceTo(corners[i - 1])));
		const after = corners[i].clone().lerp(corners[i + 1], Math.min(0.5, bend / corners[i].distanceTo(corners[i + 1])));
		path.add(new THREE.LineCurve3(from, before));
		path.add(new THREE.QuadraticBezierCurve3(before, corners[i], after));
		from = after;
	}
	path.add(new THREE.LineCurve3(from, corners[corners.length - 1]));
	return new THREE.TubeGeometry(path, 72, 0.42, 8);
}

/** Turned wood, standing up from its foot at y = 0, with a waist for the thumb. */
export function handleShape(): THREE.BufferGeometry {
	const outline = [
		[0, 0],
		[1.1, 0.1],
		[1.75, 0.9],
		[1.9, 2.4],
		[1.6, 5],
		[1.35, 7.5],
		[1.55, 10],
		[1.45, 11.6],
		[1, 12.4],
		[0, 12.5]
	].map(([x, y]) => new THREE.Vector2(x, y));
	return new THREE.LatheGeometry(new THREE.SplineCurve(outline).getPoints(28).map((p) => p.setX(Math.max(0, p.x))), 20);
}

/** Where a ray meets a wall's plane, as cm along it and height. False when it never does. */
export function hitWall(wall: WallSide, ray: THREE.Ray, out: { along: number; y: number }): boolean {
	const { axis, at } = WALL_AREAS[wall];
	const { origin, direction } = ray;
	const t = axis === 'x' ? (at - origin.z) / direction.z : (at - origin.x) / direction.x;
	if (!(t > 0 && t < Infinity)) return false;
	out.along = axis === 'x' ? origin.x + direction.x * t : origin.z + direction.z * t;
	out.y = origin.y + direction.y * t;
	return true;
}

/** The turn left to hang straight down again, the short way round. */
export function turnUpright(angle: number): number {
	return -(angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI)));
}
