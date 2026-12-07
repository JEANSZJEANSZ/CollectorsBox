import { expect, test } from 'vitest';
import { computeStreak } from './streak';

const T = '2026-12-06';

test('no days', () => {
	expect(computeStreak([], T)).toEqual({ current: 0, longest: 0 });
});
test('three days ending today', () => {
	expect(computeStreak(['2026-12-04', '2026-12-05', '2026-12-06'], T)).toEqual({ current: 3, longest: 3 });
});
test('yesterday still counts', () => {
	expect(computeStreak(['2026-12-04', '2026-12-05'], T)).toEqual({ current: 2, longest: 2 });
});
test('a gap resets current but keeps longest', () => {
	expect(computeStreak(['2026-12-03', '2026-12-04'], T)).toEqual({ current: 0, longest: 2 });
});
test('order and duplicates do not matter', () => {
	expect(computeStreak(['2026-12-06', '2026-12-04', '2026-12-05', '2026-12-05'], T)).toEqual({ current: 3, longest: 3 });
});
test('crosses a year boundary', () => {
	expect(computeStreak(['2026-12-31', '2027-01-01'], '2027-01-01').current).toBe(2);
});
