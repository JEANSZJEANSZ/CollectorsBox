import { describe, expect, test } from 'vitest';
import { Ray, Vector3 } from 'three';
import { swing } from './swing';
import { handleShape, hitWall, sleeveShape, turnUpright, wireShape } from './rollerModel';

describe('hitWall', () => {
	const at = { along: 0, y: 0 };
	test('meets the back wall from in front, and the side wall from the right', () => {
		const eye = new Vector3(0, 50, 300);
		expect(hitWall('back', new Ray(eye, new Vector3(-100, 20, -100).sub(eye).normalize()), at)).toBe(true);
		expect([at.along, at.y].map(Math.round)).toEqual([-100, 20]);
		const right = new Vector3(300, 50, 0);
		expect(hitWall('side', new Ray(right, new Vector3(-150, 160, 80).sub(right).normalize()), at)).toBe(true);
		expect([at.along, at.y].map(Math.round)).toEqual([80, 160]);
	});
	test('misses when looking along the wall or away from it', () => {
		const eye = new Vector3(0, 50, 300);
		expect(hitWall('back', new Ray(eye, new Vector3(1, 0, 0)), at)).toBe(false);
		expect(hitWall('back', new Ray(eye, new Vector3(0, 0, 1)), at)).toBe(false);
	});
});

test('the roller turns across its path, and rolling back the same way needs no turn', () => {
	expect(swing(0, 0, 1, 100)).toBeCloseTo(0);
	expect(swing(0, 0, -1, 100)).toBeCloseTo(0);
	expect(Math.abs(swing(0, 1, 0, 100))).toBeCloseTo(Math.PI / 2);
	expect(swing(Math.PI / 4, -1, 1, 100)).toBeCloseTo(0);
	expect(swing(20 * Math.PI, 1, 1, 100)).toBeCloseTo(-Math.PI / 4);
});

test('a tremble hardly turns the roller', () => {
	expect(Math.abs(swing(0, 1, 0, 0.1))).toBeLessThan(0.06);
});

test('the handle comes back down the short way', () => {
	expect(turnUpright(0.5)).toBeCloseTo(-0.5);
	expect(turnUpright(2 * Math.PI - 0.5)).toBeCloseTo(0.5);
});

test.each([8, 18, 32])('a %i cm roller is that wide', (cm) => {
	const sleeve = sleeveShape(cm);
	sleeve.computeBoundingBox();
	expect(sleeve.boundingBox!.max.x - sleeve.boundingBox!.min.x).toBeCloseTo(cm, 3);
	for (const shape of [sleeve, wireShape(cm), handleShape()]) {
		expect(Array.from(shape.attributes.position.array).every(Number.isFinite)).toBe(true);
	}
});
