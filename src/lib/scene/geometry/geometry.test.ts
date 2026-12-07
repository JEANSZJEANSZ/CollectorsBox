import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildCutoutGeometry } from './cutout';
import {
	buildCardGeometry,
	CARD_THICKNESS_CM,
	COLLIDER_MIN_THICKNESS_CM,
	colliderPointsFor,
	cardHalfExtents
} from './card';
import { CUTOUT_DEPTH_CM } from './cutout';

function box(g: THREE.BufferGeometry) {
	g.computeBoundingBox();
	const b = g.boundingBox!;
	return { size: b.getSize(new THREE.Vector3()), center: b.getCenter(new THREE.Vector3()) };
}

describe('card geometry', () => {
	it('is 5.6 x thin x 14 cm and centered', () => {
		const { size, center } = box(buildCardGeometry(56, 140));
		expect(size.x).toBeCloseTo(5.6, 3);
		expect(size.z).toBeCloseTo(14, 3);
		expect(size.y).toBeGreaterThanOrEqual(CARD_THICKNESS_CM - 1e-6);
		expect(size.y).toBeLessThan(0.5);
		expect(Math.abs(center.x)).toBeLessThan(0.01);
		expect(Math.abs(center.z)).toBeLessThan(0.01);
	});
	it('has 3 material groups and front UVs within 0..1', () => {
		const g = buildCardGeometry(56, 140);
		expect(g.groups.map((x) => x.materialIndex).sort()).toEqual([0, 1, 2]);
		const uv = g.getAttribute('uv');
		const front = g.groups.find((x) => x.materialIndex === 0)!;
		for (let v = front.start; v < front.start + front.count; v++) {
			expect(uv.getX(v)).toBeGreaterThanOrEqual(-1e-6);
			expect(uv.getX(v)).toBeLessThanOrEqual(1 + 1e-6);
			expect(uv.getY(v)).toBeGreaterThanOrEqual(-1e-6);
			expect(uv.getY(v)).toBeLessThanOrEqual(1 + 1e-6);
		}
	});
	it('with curl 0 is exactly thickness thick', () => {
		const { size } = box(buildCardGeometry(56, 140, { curl: 0 }));
		expect(Math.abs(size.y - CARD_THICKNESS_CM)).toBeLessThan(1e-6);
	});
	it('collider points are at least min thickness thick', () => {
		const pts = colliderPointsFor(buildCardGeometry(56, 140, { curl: 0 }));
		let min = Infinity,
			max = -Infinity;
		for (let i = 1; i < pts.length; i += 3) {
			min = Math.min(min, pts[i]);
			max = Math.max(max, pts[i]);
		}
		expect(max - min).toBeGreaterThanOrEqual(COLLIDER_MIN_THICKNESS_CM - 1e-6);
	});
	it('half extents', () => {
		const h = cardHalfExtents(56, 140);
		expect(h[0]).toBeCloseTo(2.8);
		expect(h[1]).toBeCloseTo(0.1);
		expect(h[2]).toBeCloseTo(7);
	});
});

describe('cutout geometry', () => {
	it('unit square at 100x100 mm is 10 x ~0.3 x 10 cm', () => {
		const { size } = box(
			buildCutoutGeometry([[0, 0], [1, 0], [1, 1], [0, 1]], 100, 100)
		);
		expect(size.x).toBeGreaterThanOrEqual(10 - 1e-3);
		expect(size.x).toBeLessThan(10.3);
		expect(size.z).toBeGreaterThanOrEqual(10 - 1e-3);
		expect(size.z).toBeLessThan(10.3);
		expect(size.y).toBeGreaterThanOrEqual(CUTOUT_DEPTH_CM - 1e-6);
		expect(size.y).toBeLessThan(0.8);
	});
	it('has 3 groups', () => {
		const g = buildCutoutGeometry([[0, 0], [1, 0], [1, 1], [0, 1]], 100, 100);
		expect(new Set(g.groups.map((x) => x.materialIndex))).toEqual(new Set([0, 1, 2]));
	});
});
