import { describe, expect, test } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { toCanvas, WALL_AREAS } from '#lib/paint/wall';
import { blendShots, deskShot, ROOM_BOUNDS, roomShot, wallShot, type Shot } from './view';

function look(shot: Shot, aspect: number): PerspectiveCamera {
	const cam = new PerspectiveCamera(shot.fov, aspect, 20, 6000);
	const [x, y, z] = shot.target;
	const flat = shot.distance * Math.cos(shot.elevation);
	cam.position.set(x + flat * Math.sin(shot.azimuth), y + shot.distance * Math.sin(shot.elevation), z + flat * Math.cos(shot.azimuth));
	cam.lookAt(x, y, z);
	cam.updateMatrixWorld();
	cam.updateProjectionMatrix();
	return cam;
}

const { min, max } = ROOM_BOUNDS;

describe('roomShot', () => {
	test.each([
		['small phone', 320 / 568, 0.65],
		['phone', 390 / 844, 0.75],
		['phone, panel open', 390 / 844, 0.45],
		['laptop', 1440 / 900, 0.8]
	])('%s: the whole studio is in the free part of the frame, and fills it', (_, aspect, tall) => {
		const cam = look(roomShot(aspect, tall), aspect);
		let widest = 0;
		let highest = 0;
		for (const x of [min[0], max[0]])
			for (const y of [min[1], max[1]])
				for (const z of [min[2], max[2]]) {
					if (x === max[0] && y === max[1] && z === max[2]) continue;
					const p = new Vector3(x, y, z).project(cam);
					widest = Math.max(widest, Math.abs(p.x));
					highest = Math.max(highest, Math.abs(p.y));
				}
		expect(widest).toBeLessThanOrEqual(0.995);
		expect(highest).toBeLessThanOrEqual(tall + 0.001);
		expect(Math.max(widest / 0.99, highest / tall)).toBeGreaterThan(0.99);
	});
});

describe('wallShot fits the whole wall', () => {
	const cases = (['back', 'side'] as const).flatMap((wall) => [0.46, 1, 2].flatMap((aspect) => [1, 0.5].map((tall) => ({ wall, aspect, tall }))));
	test.each(cases)('$wall wall, aspect $aspect, $tall of the height free', ({ wall, aspect, tall }) => {
		const shot = wallShot(wall, aspect, tall);
		expect(shot.azimuth).toBeCloseTo(wall === 'back' ? 0 : Math.PI / 2, 6);
		expect(shot.elevation).toBe(0);
		const cam = look(shot, aspect);
		const { axis, from, to, bottom, top, at } = WALL_AREAS[wall];
		let widest = 0;
		let highest = 0;
		for (const along of [from, to])
			for (const y of [bottom, top]) {
				const p = (axis === 'x' ? new Vector3(along, y, at) : new Vector3(at, y, along)).project(cam);
				expect(p.z).toBeLessThan(1);
				widest = Math.max(widest, Math.abs(p.x));
				highest = Math.max(highest, Math.abs(p.y));
			}
		expect(widest).toBeLessThan(1);
		expect(highest).toBeLessThan(tall);
		// As close as it can be, so there is as much wall as possible to paint on.
		expect(Math.max(widest, highest / tall)).toBeGreaterThan(0.94);
		// Straight on: the middle of the picture is in the middle of the frame.
		const middle = toCanvas(wall, axis === 'x' ? shot.target[0] : shot.target[2], shot.target[1]);
		const { w, h } = WALL_AREAS[wall].px;
		expect(middle.x).toBeCloseTo(w / 2, 3);
		expect(middle.y).toBeCloseTo(h / 2, 3);
	});
});

test('the desk view shows the desk from edge to edge', () => {
	const aspect = 390 / 844;
	const cam = look(deskShot(aspect), aspect);
	for (const x of [-60, 60]) expect(Math.abs(new Vector3(x, 0, 0).project(cam).x)).toBeLessThan(1);
});

test('blending starts and ends exactly on the two shots', () => {
	const a = roomShot(0.5);
	const b = deskShot(0.5);
	expect(blendShots(a, b, 0)).toEqual(a);
	const end = blendShots(a, b, 1);
	expect(end.distance).toBeCloseTo(b.distance, 6);
	expect(end.azimuth).toBeCloseTo(b.azimuth, 6);
	const half = blendShots(a, b, 0.5);
	expect(half.distance).toBeGreaterThan(b.distance);
	expect(half.distance).toBeLessThan(a.distance);
});
