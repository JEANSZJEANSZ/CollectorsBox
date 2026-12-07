import { expect, test } from 'vitest';
import { addDays, localDateOf, monthKeyOf, todayIn } from './dates';

test('localDateOf uses the given timezone', () => {
	expect(localDateOf(Date.UTC(2026, 11, 6, 15, 50), 'Asia/Bangkok')).toBe('2026-12-06');
	expect(localDateOf(Date.UTC(2026, 11, 6, 17, 10), 'Asia/Bangkok')).toBe('2026-12-07');
	expect(localDateOf(Date.UTC(2026, 11, 7, 4, 50), 'America/Los_Angeles')).toBe('2026-12-06');
});

test('localDateOf handles a DST boundary', () => {
	expect(localDateOf(Date.UTC(2026, 2, 8, 7, 30), 'America/Los_Angeles')).toBe('2026-03-07');
});

test('monthKeyOf and addDays', () => {
	expect(monthKeyOf('2026-12-06')).toBe('2026-12');
	expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
	expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
});

test('todayIn uses now in that timezone', () => {
	expect(todayIn('Asia/Bangkok', Date.UTC(2026, 11, 6, 17, 10))).toBe('2026-12-07');
});
