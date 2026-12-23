import { eq } from 'drizzle-orm';
import { normalizeDecor, type Decor } from '#lib/shared/decor';
import { isScan } from '#lib/shared/scans';
import { getDb } from './db/client';
import { decors } from './db/schema';
import type { AppEnv } from './env';
import { deletePaint, paintExists } from './paint';
import { deleteScans, scanExists } from './scans';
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
const scanIds = (decor: Decor) => Object.values(decor.scans).map((scan) => scan.id);

/** Stores the normalised decor and returns what was stored. Paint and scans it no longer uses are deleted. */
export async function saveDecor(env: AppEnv, userId: string, raw: unknown): Promise<Decor> {
	const stored = await getDecor(env, userId);
	const said = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
	const { paint, layout, scans } = stored;
	// An older copy of the app says nothing about paint, moved furniture or scans; that must not undo them.
	const kept: Record<string, unknown> = { paint, layout, scans, ...said };
	// It doesn't know where scans stand either, even when it does say where the furniture is.
	if (!('scans' in said) && typeof said.layout === 'object' && said.layout !== null)
		kept.layout = { ...Object.fromEntries(Object.entries(layout).filter(([id]) => isScan(id))), ...said.layout };
	const decor = normalizeDecor(kept);

	const paints = change(paintIds(stored), paintIds(decor));
	const models = change(scanIds(stored), scanIds(decor));
	const [paintFound, scansFound] = await Promise.all([
		Promise.all(paints.added.map((id) => paintExists(env, userId, id))),
		Promise.all(models.added.map((id) => scanExists(env, userId, id)))
	]);
	if (paintFound.includes(false)) throw new ValidationError('no such paint');
	if (scansFound.includes(false)) throw new ValidationError('no such scan');
	const values = { data: JSON.stringify(decor), updatedAt: Date.now() };
	await getDb(env)
		.insert(decors)
		.values({ userId, ...values })
		.onConflictDoUpdate({ target: decors.userId, set: values });
	// Only after the row is written, so a failed save never loses a file. One left behind does no harm.
	await Promise.allSettled([deletePaint(env, userId, paints.gone), deleteScans(env, userId, models.gone)]);
	return decor;
}

function change(before: string[], after: string[]) {
	return { added: after.filter((id) => !before.includes(id)), gone: before.filter((id) => !after.includes(id)) };
}
