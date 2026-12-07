import { and, eq } from 'drizzle-orm';
import type { Db } from './db/client';
import { friendships } from './db/schema';

export async function areFriends(db: Db, a: string, b: string): Promise<boolean> {
	if (a === b) return false;
	const [userA, userB] = a < b ? [a, b] : [b, a];
	const rows = await db
		.select({ a: friendships.userA })
		.from(friendships)
		.where(and(eq(friendships.userA, userA), eq(friendships.userB, userB)));
	return rows.length > 0;
}

/** Owners see everything of theirs (trash included); friends see only public, non-trashed items. */
export async function canViewItem(
	db: Db,
	viewerId: string,
	item: { userId: string; isPrivate: boolean; deletedAt: number | null }
): Promise<'owner' | 'friend' | false> {
	if (item.userId === viewerId) return 'owner';
	if (item.isPrivate || item.deletedAt !== null) return false;
	return (await areFriends(db, viewerId, item.userId)) ? 'friend' : false;
}
