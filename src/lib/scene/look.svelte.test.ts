import { describe, expect, test } from 'vitest';
import { axes, LIMITS, Look, soft, STRETCH } from './look.svelte.ts';
import { roomShot } from './view';

const shot = roomShot(390 / 844, 0.75);
const settle = (look: Look, seconds = 5) => {
	for (let t = 0; t < seconds; t += 1 / 60) look.step(1 / 60);
};
const CM = 1;

test('past a limit it gives way less and less, and never more than its stretch', () => {
	expect(soft(3, 0, 5, 1)).toBe(3);
	expect(soft(5.5, 0, 5, 1)).toBeLessThan(5.5);
	expect(soft(1e6, 0, 5, 1)).toBeLessThanOrEqual(6);
	expect(soft(-1e6, 0, 5, 1)).toBeGreaterThanOrEqual(-1);
});

test('the camera never gets behind a wall or under the floor, however hard it is pulled', () => {
	const { yaw, pitch, across, up } = LIMITS.room;
	const s = STRETCH.angle;
	for (const [aspect, tall] of [[0.46, 0.45], [0.56, 0.65], [1, 0.8], [2.2, 0.8], [2.2, 0.4]])
		for (const y of [yaw[0] - s, 0, yaw[1] + s])
			for (const p of [pitch[0] - s, 0, pitch[1] + s])
				for (const a of [-1, 1])
					for (const b of [-1, 1]) {
						const { target, azimuth, elevation, distance } = roomShot(aspect, tall);
						const { back, right, up: over } = axes(azimuth + y, elevation + p);
						const at = [0, 1, 2].map((i) => target[i] + back[i] * distance + right[i] * a * across * 0.8 + over[i] * b * up * 0.8);
						expect(at[0], `x at ${aspect} ${y} ${p}`).toBeGreaterThan(-150);
						expect(at[2], `z at ${aspect} ${y} ${p}`).toBeGreaterThan(-100);
						expect(at[1], `y at ${aspect} ${y} ${p}`).toBeGreaterThan(-70);
					}
});

describe('letting go', () => {
	test('the whole view drifts home: gently off, and fading out', () => {
		const look = new Look();
		look.turn(120, 0, shot, 390);
		settle(look, 1);
		const from = look.at.yaw;
		expect(from).toBeLessThan(-0.2);
		look.release(true);
		const path = [from];
		for (let i = 0; i < 180; i++) {
			look.step(1 / 60);
			path.push(look.at.yaw);
		}
		const steps = path.slice(1).map((v, i) => v - path[i]);
		const fastest = steps.indexOf(Math.max(...steps));
		expect(fastest).toBeGreaterThan(5); // it doesn't jerk away
		expect(fastest).toBeLessThan(40);
		expect(steps.every((d) => d >= -1e-9)).toBe(true); // no bounce
		expect(steps[120]).toBeLessThan(steps[fastest] / 20);
		expect(look.at.yaw).toBeCloseTo(0, 2);
		expect(look.away).toBe(false);
	});
	test('closer in, or while arranging, it stays where it was put', () => {
		const look = new Look();
		look.zoom(3, 40, 60, CM);
		look.turn(60, 20, shot, 390);
		look.release(true);
		settle(look);
		expect(1 / look.at.inv).toBeCloseTo(3, 3);
		expect(look.at.yaw).toBeLessThan(-0.05);
		expect(look.away).toBe(true);
		look.home();
		settle(look);
		expect(look.at.inv).toBeCloseTo(1, 4);

		look.turn(60, 0, shot, 390);
		look.release(false);
		settle(look);
		expect(look.at.yaw).toBeLessThan(-0.1);
	});
	test('pulled too far, it comes back to the limit', () => {
		const look = new Look();
		look.zoom(100, 0, 0, CM);
		look.turn(-5000, 5000, shot, 390);
		settle(look, 1);
		expect(1 / look.at.inv).toBeGreaterThan(5);
		look.release(true);
		settle(look);
		expect(1 / look.at.inv).toBeCloseTo(5, 3);
		expect(look.at.yaw).toBeCloseTo(LIMITS.room.yaw[1], 3);
		expect(look.at.pitch).toBeCloseTo(LIMITS.room.pitch[1], 3);
	});
});

test('zooming keeps what is under the fingers there, all the way', () => {
	const look = new Look();
	const [x, y] = [90, -70];
	look.zoom(2.5, x, y, CM);
	for (let i = 0; i < 60; i++) {
		look.step(1 / 60);
		// The spot that was at (x, y) at zoom 1, seen now.
		expect((x * CM - look.at.a) / look.at.inv).toBeCloseTo(x, 4);
		expect((y * CM - look.at.b) / look.at.inv).toBeCloseTo(y, 4);
	}
});

test('a slow phone ends up in the same place at the same time', () => {
	const [fast, slow] = [new Look(), new Look()];
	for (const l of [fast, slow]) l.zoom(2, 10, 10, CM);
	for (let i = 0; i < 24; i++) fast.step(1 / 120);
	for (let i = 0; i < 3; i++) slow.step(1 / 15);
	expect(slow.at.inv).toBeCloseTo(fast.at.inv, 6);
});
