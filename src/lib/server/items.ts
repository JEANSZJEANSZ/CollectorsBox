import { and, desc, eq, isNotNull, isNull, lt } from 'drizzle-orm';
import { localDateOf, monthKeyOf, todayIn } from '#lib/shared/dates';
import { cardDims } from '#lib/shared/sizes';
import { computeStreak } from '#lib/shared/streak';
import type { ItemDTO, NewItemMeta, Quat, Tag, Vec3 } from '#lib/shared/types';
import { TAGS } from '#lib/shared/types';
import { areFriends } from './access';
import { getDb } from './db/client';
import { items, users } from './db/schema';
import type { AppEnv } from './env';
import { deleteImages, imageKeys, imageUrl, putImages } from './images';
import { isRealDate, NotFoundError, parseText, ValidationError } from './validate';

type Row = typeof items.$inferSelect;
const DAY = 86_400_000;
const TRASH_DAYS = 30;

export function rowToDTO(r: Row): ItemDTO {
	return {
		id: r.id,
		itemDate: r.itemDate,
		monthKey: r.monthKey,
		kind: r.kind as ItemDTO['kind'],
		title: r.title,
		note: r.note,
		tag: r.tag as Tag,
		isPrivate: r.isPrivate,
		frontUrl: imageUrl(r.frontKey),
		backUrl: r.backKey ? imageUrl(r.backKey) : null,
		thumbUrl: imageUrl(r.thumbKey),
		outline: r.outline ? (JSON.parse(r.outline) as [number, number][]) : null,
		widthMm: r.widthMm,
		heightMm: r.heightMm,
		capturedAt: r.capturedAt,
		location: r.location as 'box' | 'desk',
		pos: r.posX === null || r.posY === null || r.posZ === null ? null : ([r.posX, r.posY, r.posZ] as Vec3),
		rot: r.rot ? (JSON.parse(r.rot) as Quat) : null,
		layoutUpdatedAt: r.layoutUpdatedAt,
		deletedAt: r.deletedAt
	};
}

async function ownRow(env: AppEnv, userId: string, id: string): Promise<Row> {
	const row = (
		await getDb(env)
			.select()
			.from(items)
			.where(and(eq(items.id, id), eq(items.userId, userId)))
	)[0];
	if (!row) throw new NotFoundError('Item not found');
	return row;
}

export async function createItem(
	env: AppEnv,
	userId: string,
	meta: NewItemMeta,
	files: { front: Blob; back: Blob | null; thumb: Blob }
): Promise<{ item: ItemDTO; created: boolean }> {
	const db = getDb(env);
	const existing = (await db.select().from(items).where(eq(items.id, meta.id)))[0];
	if (existing) {
		if (existing.userId !== userId) throw new ValidationError('That item id is already in use');
		return { item: rowToDTO(existing), created: false };
	}

	const keys = imageKeys(userId, meta.id);
	await putImages(env.BUCKET, keys, files);
	const dims = cardDims(meta.aspect, meta.size);
	const row = {
		id: meta.id,
		userId,
		itemDate: meta.itemDate,
		monthKey: monthKeyOf(meta.itemDate),
		kind: meta.kind,
		title: meta.title,
		note: meta.note,
		tag: meta.tag,
		isPrivate: meta.isPrivate,
		frontKey: keys.front,
		backKey: meta.hasBack ? keys.back : null,
		thumbKey: keys.thumb,
		outline: meta.outline ? JSON.stringify(meta.outline) : null,
		widthMm: dims.widthMm,
		heightMm: dims.heightMm,
		capturedAt: meta.capturedAt,
		capturedDay: localDateOf(meta.capturedAt, meta.timezone),
		createdAt: Date.now()
	};
	try {
		await db.insert(items).values(row);
	} catch (e) {
		// A concurrent retry of the same upload may have won the insert; its images share these keys.
		const winner = (await db.select().from(items).where(eq(items.id, meta.id)))[0];
		if (winner && winner.userId === userId) return { item: rowToDTO(winner), created: false };
		await deleteImages(env.BUCKET, keys);
		throw e;
	}
	await db.update(users).set({ timezone: meta.timezone }).where(eq(users.id, userId));
	await getStreak(env, userId); // raises users.longestStreak when beaten
	const saved = (await db.select().from(items).where(eq(items.id, meta.id)))[0];
	return { item: rowToDTO(saved), created: true };
}

export async function listOwnItems(env: AppEnv, userId: string): Promise<ItemDTO[]> {
	await purgeExpired(env, userId);
	const rows = await getDb(env)
		.select()
		.from(items)
		.where(and(eq(items.userId, userId), isNull(items.deletedAt)))
		.orderBy(desc(items.capturedAt));
	return rows.map(rowToDTO);
}

export async function listTrash(env: AppEnv, userId: string): Promise<ItemDTO[]> {
	await purgeExpired(env, userId);
	const rows = await getDb(env)
		.select()
		.from(items)
		.where(and(eq(items.userId, userId), isNotNull(items.deletedAt)))
		.orderBy(desc(items.deletedAt));
	return rows.map(rowToDTO);
}

export async function updateItem(
	env: AppEnv,
	userId: string,
	id: string,
	patch: Record<string, unknown>
): Promise<ItemDTO> {
	const row = await ownRow(env, userId, id);
	if (row.deletedAt !== null) throw new NotFoundError('Item not found');
	const set: Partial<typeof items.$inferInsert> = {};
	if ('title' in patch) set.title = parseText(patch.title, 80, 'title');
	if ('note' in patch) set.note = parseText(patch.note, 1000, 'note');
	if ('tag' in patch) {
		if (!(TAGS as readonly unknown[]).includes(patch.tag)) throw new ValidationError('bad tag');
		set.tag = patch.tag as string;
	}
	if ('isPrivate' in patch) {
		if (typeof patch.isPrivate !== 'boolean') throw new ValidationError('bad isPrivate');
		set.isPrivate = patch.isPrivate;
	}
	if ('itemDate' in patch) {
		if (!isRealDate(patch.itemDate)) throw new ValidationError('bad itemDate');
		set.itemDate = patch.itemDate;
		set.monthKey = monthKeyOf(patch.itemDate);
	}
	if (Object.keys(set).length > 0) {
		await getDb(env).update(items).set(set).where(eq(items.id, id));
	}
	return rowToDTO(await ownRow(env, userId, id));
}

export async function trashItem(env: AppEnv, userId: string, id: string): Promise<void> {
	const row = await ownRow(env, userId, id);
	if (row.deletedAt !== null) return;
	await getDb(env)
		.update(items)
		.set({ deletedAt: Date.now(), location: 'box', posX: null, posY: null, posZ: null, rot: null })
		.where(eq(items.id, id));
}

export async function restoreItem(env: AppEnv, userId: string, id: string): Promise<ItemDTO> {
	const row = await ownRow(env, userId, id);
	if (row.deletedAt !== null && row.deletedAt < Date.now() - TRASH_DAYS * DAY) {
		throw new NotFoundError('Item not found'); // past the 30 days, waiting to be purged
	}
	await getDb(env).update(items).set({ deletedAt: null }).where(eq(items.id, id));
	return rowToDTO(await ownRow(env, userId, id));
}

export async function purgeExpired(env: AppEnv, userId: string, now: number = Date.now()): Promise<void> {
	const db = getDb(env);
	const expired = await db
		.select()
		.from(items)
		.where(and(eq(items.userId, userId), lt(items.deletedAt, now - TRASH_DAYS * DAY)));
	for (const r of expired) {
		await deleteImages(env.BUCKET, imageKeys(userId, r.id));
		await db.delete(items).where(eq(items.id, r.id));
	}
}

export async function getStreak(
	env: AppEnv,
	userId: string
): Promise<{ current: number; longest: number }> {
	const db = getDb(env);
	const user = (await db.select().from(users).where(eq(users.id, userId)))[0];
	if (!user) throw new NotFoundError('User not found');
	const days = (
		await db.selectDistinct({ d: items.capturedDay }).from(items).where(eq(items.userId, userId))
	).map((r) => r.d);
	const { current, longest } = computeStreak(days, todayIn(user.timezone));
	const best = Math.max(user.longestStreak, longest);
	if (best > user.longestStreak) {
		await db.update(users).set({ longestStreak: best }).where(eq(users.id, userId));
	}
	return { current, longest: best };
}

/** A friend's desk as they left it. Null when not friends; private and trashed items never appear. */
export async function listFriendItems(env: AppEnv, viewerId: string, ownerId: string): Promise<ItemDTO[] | null> {
	const db = getDb(env);
	if (!(await areFriends(db, viewerId, ownerId))) return null;
	const rows = await db
		.select()
		.from(items)
		.where(and(eq(items.userId, ownerId), eq(items.isPrivate, false), isNull(items.deletedAt)))
		.orderBy(desc(items.capturedAt));
	return rows.map(rowToDTO);
}
