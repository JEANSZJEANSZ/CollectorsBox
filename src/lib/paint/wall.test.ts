import { describe, expect, test } from 'vitest';
import type { WallSide } from '#lib/shared/decor';
import { pixelsPerCm, ROLLERS, toCanvas, TRAY, WALL_AREAS } from './wall';

describe.each<WallSide>(['back', 'side'])('%s wall', (wall) => {
	const a = WALL_AREAS[wall];

	test('corners of the wall land on corners of its canvas, and the middle on the middle', () => {
		const at = (along: number, y: number) => {
			const p = toCanvas(wall, along, y);
			return [Math.round(p.x), Math.round(p.y)];
		};
		expect(at(a.from, a.top)).toEqual([0, 0]);
		expect(at(a.to, a.top)).toEqual([a.px.w, 0]);
		expect(at(a.from, a.bottom)).toEqual([0, a.px.h]);
		expect(at(a.to, a.bottom)).toEqual([a.px.w, a.px.h]);
		const mid = toCanvas(wall, (a.from + a.to) / 2, (a.top + a.bottom) / 2);
		expect(mid.x).toBeCloseTo(a.px.w / 2, 6);
		expect(mid.y).toBeCloseTo(a.px.h / 2, 6);
	});

	test('the long edge is 1024 pixels, at the same scale both ways', () => {
		expect(Math.max(a.px.w, a.px.h)).toBe(1024);
		expect(a.px.w / (a.to - a.from)).toBeCloseTo(pixelsPerCm(wall), 1);
	});
});

test('twelve tray colours and three rollers, each different and labelled in plain words', () => {
	expect(TRAY).toHaveLength(12);
	expect(new Set(TRAY.map((t) => t.color)).size).toBe(12);
	for (const { label, color } of TRAY) {
		expect(color).toMatch(/^#[0-9a-f]{6}$/);
		expect(label).toMatch(/^[A-Za-z ]{2,14}$/);
	}
	expect(ROLLERS.map((r) => r.cm)).toEqual([8, 18, 32]);
});
