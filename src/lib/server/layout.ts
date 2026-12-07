import { and, eq, isNull, lt, or } from 'drizzle-orm';
import { DESK_CAP } from '#lib/shared/sizes';
import type { LayoutUpdate } from '#lib/shared/types';
import { getDb } from './db/client';
import { items } from './db/schema';
import type { AppEnv } from './env';

/** Last write wins per item (by layoutUpdatedAt); the desk holds at most DESK_CAP items. */
export async function applyLayout(
	env: AppEnv,
	userId: string,
	updates: LayoutUpdate[]
): Promise<{ applied: string[]; skipped: string[] }> {
	const db = getDb(env);
	const mine = await db
		.select({
			id: items.id,
			location: items.location,
			layoutUpdatedAt: items.layoutUpdatedAt,
			deletedAt: items.deletedAt
		})
		.from(items)
		.where(and(eq(items.userId, userId), isNull(items.deletedAt)));
	const byId = new Map(mine.map((r) => [r.id, r]));
	let deskCount = mine.filter((r) => r.location === 'desk').length;
	const applied: string[] = [];
	const skipped: string[] = [];

	for (const u of updates) {
		const cur = byId.get(u.id);
		if (!cur || (cur.layoutUpdatedAt !== null && cur.layoutUpdatedAt >= u.layoutUpdatedAt)) {
			skipped.push(u.id);
			continue;
		}
		const toDesk = u.location === 'desk' && cur.location !== 'desk';
		if (toDesk && deskCount >= DESK_CAP) {
			skipped.push(u.id);
			continue;
		}
		const done = await db
			.update(items)
			.set({
				location: u.location,
				posX: u.pos ? u.pos[0] : null,
				posY: u.pos ? u.pos[1] : null,
				posZ: u.pos ? u.pos[2] : null,
				rot: u.rot ? JSON.stringify(u.rot) : null,
				layoutUpdatedAt: u.layoutUpdatedAt
			})
			.where(
				and(
					eq(items.id, u.id),
					eq(items.userId, userId),
					isNull(items.deletedAt),
					or(isNull(items.layoutUpdatedAt), lt(items.layoutUpdatedAt, u.layoutUpdatedAt))
				)
			)
			.returning({ id: items.id });
		if (done.length === 0) {
			skipped.push(u.id);
			continue;
		}
		if (toDesk) deskCount++;
		if (u.location === 'box' && cur.location === 'desk') deskCount--;
		cur.location = u.location;
		cur.layoutUpdatedAt = u.layoutUpdatedAt;
		applied.push(u.id);
	}
	return { applied, skipped };
}
