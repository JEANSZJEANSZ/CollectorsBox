import * as THREE from 'three';
import { onTable, PIECES, pose, SURFACE_Y, type PieceId, type Places, type Spot } from '#lib/shared/pieces';

/** Screen rectangle, in pixels. */
export interface Frame {
	left: number;
	top: number;
	right: number;
	bottom: number;
}

/** Fingers need at least this much to hit. */
const TOUCH = 44;

const corner = new THREE.Vector3();

/** What a piece covers on screen. */
export function frameOf(id: PieceId, now: Places, box: THREE.Box3 | undefined, camera: THREE.Camera, width: number, height: number): Frame | null {
	const spot = now[id];
	if (!spot) return null;
	const p = pose(spot, now.table);
	const { half, tall, kind } = PIECES[id];
	const { min, max } = box ?? new THREE.Box3(new THREE.Vector3(-half[0], kind === 'wall' ? -half[1] : 0, kind === 'wall' ? 0 : -half[0]), new THREE.Vector3(half[0], kind === 'wall' ? half[1] : tall, kind === 'wall' ? 3 : half[0]));
	const out: Frame = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
	for (let i = 0; i < 8; i++) {
		corner.set(i & 1 ? min.x : max.x, i & 2 ? min.y : max.y, i & 4 ? min.z : max.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, p.turn);
		corner.set(corner.x + p.x, corner.y + p.y, corner.z + p.z).project(camera);
		const x = (corner.x * 0.5 + 0.5) * width;
		const y = (0.5 - corner.y * 0.5) * height;
		out.left = Math.min(out.left, x);
		out.right = Math.max(out.right, x);
		out.top = Math.min(out.top, y);
		out.bottom = Math.max(out.bottom, y);
	}
	return out;
}

/**
 * The piece meant by a touch at (x, y). `hit` is what is exactly under the finger, if anything.
 * That decides, except that a small thing close by comes before a big one, the rug or thin air.
 */
export function pick(x: number, y: number, frames: Iterable<[PieceId, Frame]>, hit: PieceId | null): PieceId | null {
	let near: PieceId | null = null;
	let least = Infinity;
	for (const [id, f] of frames) {
		const [w, h] = [f.right - f.left, f.bottom - f.top];
		if (id === hit && !PIECES[id].flat && Math.max(w, h) < 2 * TOUCH) return id;
		if (Math.min(w, h) >= TOUCH || PIECES[id].flat) continue;
		const [dx, dy] = [Math.abs(x - (f.left + f.right) / 2), Math.abs(y - (f.top + f.bottom) / 2)];
		if (dx > Math.max(TOUCH, w) / 2 || dy > Math.max(TOUCH, h) / 2) continue;
		if (Math.hypot(dx, dy) < least) {
			least = Math.hypot(dx, dy);
			near = id;
		}
	}
	return near ?? hit;
}

const hits: THREE.Intersection[] = [];
/** The nearest piece whose shape the ray meets. */
export function touched(ray: THREE.Raycaster, bodies: Map<PieceId, THREE.Object3D>, now: Places): PieceId | null {
	let found: PieceId | null = null;
	let least = Infinity;
	for (const [id, body] of bodies) {
		if (!now[id]) continue;
		body.updateWorldMatrix(true, true);
		body.traverseVisible((o) => {
			// The room's meshes ignore taps by themselves, so that keepsakes get them.
			if (o instanceof THREE.Mesh) THREE.Mesh.prototype.raycast.call(o, ray, hits);
		});
		for (const h of hits)
			if (h.distance < least) {
				least = h.distance;
				found = id;
			}
		hits.length = 0;
	}
	return found;
}

const plane = new THREE.Plane();
const hit = new THREE.Vector3();
function reach(ray: THREE.Ray, axis: 'x' | 'y' | 'z', at: number): THREE.Vector3 | null {
	plane.normal.set(+(axis === 'x'), +(axis === 'y'), +(axis === 'z'));
	plane.constant = -at;
	return ray.intersectPlane(plane, hit);
}

/** Where a ray from the camera wants a piece to be, on the first surface it meets that suits it. */
export function aimAt(id: PieceId, ray: THREE.Ray, now: Places, turn: number): Spot | null {
	const { kind, half } = PIECES[id];
	if (kind === 'beam') {
		const p = reach(ray, 'z', -52);
		return p && { on: 'beam', a: p.x, b: 0, turn };
	}
	if (kind === 'wall') {
		const back = reach(ray, 'z', -100);
		if (back && back.x >= -150) return { on: 'back', a: back.x, b: back.y, turn: 0 };
		const side = reach(ray, 'x', -150);
		return side && { on: 'side', a: side.z, b: side.y, turn: 0 };
	}
	if (kind === 'small') {
		// Highest first is nearest first, seen from above. A little past the edge still counts.
		const desk = reach(ray, 'y', SURFACE_Y.desk);
		if (desk && Math.abs(desk.x) < 64 && Math.abs(desk.z) < 39) return { on: 'desk', a: desk.x, b: desk.z, turn };
		if (half[0] <= 7) {
			const sill = reach(ray, 'y', SURFACE_Y.sill);
			if (sill && sill.x > -156 && sill.x < -127 && sill.z > -70 && sill.z < 82) return { on: 'sill', a: sill.x, b: sill.z, turn };
		}
		const top = now.table && reach(ray, 'y', SURFACE_Y.table);
		if (top && now.table) {
			const { a, b } = onTable(top.x, top.z, now.table);
			if (Math.hypot(a, b) < 21) return { on: 'table', a, b, turn };
		}
	}
	const p = reach(ray, 'y', SURFACE_Y.floor);
	return p && { on: 'floor', a: p.x, b: p.z, turn };
}
