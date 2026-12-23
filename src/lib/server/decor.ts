import { eq } from 'drizzle-orm';
import { normalizeDecor, type Decor } from '#lib/shared/decor';
import { getDb } from './db/client';
import { decors } from './db/schema';
import type { AppEnv } from './env';
import { deletePaint, paintExists } from './paint';
import { ValidationError } from './validate';

export async function getDecor(env: AppEnv, userId: string): Promise<Decor> {
	const row = (await getDb(env).select({ data: decors.data }).from(decors).where(eq(decors.userId, userId)))[0];
	if (!row) return normalizeDecor(null);
	try {
		return normalizeDecor(JSON.parse(row.data));
	} catch {
		return normalizeDecor(null);
	}
}

const paintIds = (decor: Decor) => Object.values(decor.paint).filter((id) => id !== null);

/** Stores the normalised decor and returns what was stored. Paint it no longer uses is deleted. */
export async function saveDecor(env: AppEnv, userId: string, raw: unknown): Promise<Decor> {
	const decor = normalizeDecor(raw);
	const stored = await getDecor(env, userId);
	// An older copy of the app says nothing about paint or moved furniture; that must not undo them.
	const says = (what: string) => typeof raw === 'object' && raw !== null && what in raw;
	if (!says('paint')) decor.paint = stored.paint;
	if (!says('layout')) decor.layout = stored.layout;
	const before = paintIds(stored);
	const after = paintIds(decor);
	const added = after.filter((id) => !before.includes(id));
	const found = await Promise.all(added.map((id) => paintExists(env, userId, id)));
	if (found.includes(false)) throw new ValidationError('no such paint');
	const values = { data: JSON.stringify(decor), updatedAt: Date.now() };
	await getDb(env)
		.insert(decors)
		.values({ userId, ...values })
		.onConflictDoUpdate({ target: decors.userId, set: values });
	// Only after the row is written, so a failed save never loses paint. A picture left behind does no harm.
	await deletePaint(env, userId, before.filter((id) => !after.includes(id))).catch(() => {});
	return decor;
}
