/** YYYY-MM-DD of an instant in a timezone. */
export function localDateOf(epochMs: number, timeZone: string): string {
	return new Intl.DateTimeFormat('en-CA', {
		timeZone,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).format(new Date(epochMs));
}

export function monthKeyOf(date: string): string {
	return date.slice(0, 7);
}

export function todayIn(timeZone: string, now: number = Date.now()): string {
	return localDateOf(now, timeZone);
}

export function addDays(date: string, n: number): string {
	const d = new Date(`${date}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() + n);
	return d.toISOString().slice(0, 10);
}
