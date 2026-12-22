import { describe, expect, it } from 'vitest';
import { boxHop, boxSlot, HOP_SECONDS, keepsakeDrop, SAVE_MOMENT_SECONDS } from './slots';

const steps = (end: number) => Array.from({ length: 241 }, (_, i) => (i / 240) * end);

describe('boxSlot', () => {
	it('puts January to June on the top shelf and July to December below', () => {
		expect(boxSlot(0)).toEqual([-46.25, 56, -86]);
		expect(boxSlot(5)).toEqual([46.25, 56, -86]);
		expect(boxSlot(6)).toEqual([-46.25, 28, -86]);
		expect(boxSlot(11)).toEqual([46.25, 28, -86]);
	});
});

describe('save moment timing', () => {
	it('is over in 1.2 seconds', () => {
		expect(SAVE_MOMENT_SECONDS).toBeLessThanOrEqual(1.2);
		expect(HOP_SECONDS).toBeLessThanOrEqual(SAVE_MOMENT_SECONDS);
	});
	it('starts and ends with the box exactly at rest', () => {
		const rest = { y: 0, stretch: 1, lid: 0 };
		expect(boxHop(0)).toEqual(rest);
		expect(boxHop(HOP_SECONDS)).toEqual(rest);
		expect(boxHop(9)).toEqual(rest);
	});
	it('never sinks into the shelf or reaches the plank above', () => {
		for (const t of steps(HOP_SECONDS)) {
			const { y, stretch, lid } = boxHop(t);
			expect(y).toBeGreaterThanOrEqual(0);
			// Lower row: 26 cm from its plank to the underside of the one above.
			expect(y + 12 * stretch + 17 * Math.sin(lid) + 1.2).toBeLessThan(26);
		}
	});
	it('moves without jumps', () => {
		let prev = boxHop(0);
		for (const t of steps(HOP_SECONDS)) {
			const now = boxHop(t);
			expect(Math.abs(now.y - prev.y)).toBeLessThan(0.6);
			expect(Math.abs(now.stretch - prev.stretch)).toBeLessThan(0.03);
			expect(Math.abs(now.lid - prev.lid)).toBeLessThan(0.06);
			prev = now;
		}
	});
	it('the lid is open when the keepsake goes in', () => {
		const landing = steps(SAVE_MOMENT_SECONDS).find((t) => keepsakeDrop(t).k >= 1)!;
		expect(boxHop(landing).lid).toBeGreaterThan(0.4);
		expect(keepsakeDrop(0).k).toBe(0);
	});
});
