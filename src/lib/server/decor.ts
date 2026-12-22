import { eq } from 'drizzle-orm';
import { normalizeDecor, type Decor } from '#lib/shared/decor';
import { getDb } from './db/client';
import { decors } from './db/schema';
import type { AppEnv } from './env';

export async function getDecor(env: AppEnv, userId: string): Promise<Decor> {
	const row = (await getDb(env).select({ data: decors.data }).from(decors).where(eq(decors.userId, userId)))[0];
	if (!row) return normalizeDecor(null);
	try {
		return normalizeDecor(JSON.parse(row.data));
	} catch {
		return normalizeDecor(null);
	}
}

/** Stores the normalised decor and returns what was stored. */
export async function saveDecor(env: AppEnv, userId: string, raw: unknown): Promise<Decor> {
	const decor = normalizeDecor(raw);
	const values = { data: JSON.stringify(decor), updatedAt: Date.now() };
	await getDb(env)
		.insert(decors)
		.values({ userId, ...values })
		.onConflictDoUpdate({ target: decors.userId, set: values });
	return decor;
}
