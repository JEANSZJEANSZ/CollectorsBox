import { addDays } from './dates';

/** days are YYYY-MM-DD in any order, duplicates allowed. */
export function computeStreak(days: string[], today: string): { current: number; longest: number } {
	const set = new Set(days);
	const sorted = [...set].sort();
	let longest = 0;
	let run = 0;
	let prev: string | null = null;
	for (const d of sorted) {
		run = prev !== null && addDays(prev, 1) === d ? run + 1 : 1;
		if (run > longest) longest = run;
		prev = d;
	}
	let cursor = set.has(today) ? today : addDays(today, -1);
	let current = 0;
	while (set.has(cursor)) {
		current++;
		cursor = addDays(cursor, -1);
	}
	return { current, longest };
}
