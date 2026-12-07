import { expect, test } from 'vitest';
import { applyHomography, computeHomography, invert3, type Pt } from './homography';

const unit: Pt[] = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
const quad: Pt[] = [{ x: 10, y: 20 }, { x: 110, y: 30 }, { x: 120, y: 140 }, { x: 5, y: 130 }];

test('maps each source corner onto its target corner', () => {
	const h = computeHomography(unit, quad);
	unit.forEach((p, i) => {
		const q = applyHomography(h, p);
		expect(q.x).toBeCloseTo(quad[i].x, 6);
		expect(q.y).toBeCloseTo(quad[i].y, 6);
	});
});

test('invert3 round-trips a point', () => {
	const h = computeHomography(unit, quad);
	const back = applyHomography(invert3(h), applyHomography(h, { x: 0.5, y: 0.5 }));
	expect(back.x).toBeCloseTo(0.5, 6);
	expect(back.y).toBeCloseTo(0.5, 6);
});
