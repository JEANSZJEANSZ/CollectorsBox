import { and, eq, gt, isNull, or } from 'drizzle-orm';
import { areFriends } from './access';
import type { Db } from './db/client';
import { getDb } from './db/client';
import { friendships, invites, users } from './db/schema';
import type { AppEnv } from './env';
import { getStreak } from './items';

const WEEK = 7 * 86_400_000;
const ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ0123456789'; // 32 symbols: no I, L, O, U

function newCode(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(10));
	return Array.from(bytes, (b) => ALPHABET[b % 32]).join(''); // 256 % 32 === 0, so no bias
}

export async function createInvite(
	db: Db,
	userId: string,
	origin: string
): Promise<{ code: string; url: string; expiresAt: number }> {
	const code = newCode();
	const expiresAt = Date.now() + WEEK;
	await db.insert(invites).values({ code, createdBy: userId, expiresAt });
	return { code, url: `${origin}/invite/${code}`, expiresAt };
}

export async function acceptInvite(
	db: Db,
	userId: string,
	code: string
): Promise<{ ok: true; friendId: string } | { ok: false; reason: 'invite_invalid' | 'self' }> {
	const invite = (
		await db
			.select()
			.from(invites)
			.where(and(eq(invites.code, code), isNull(invites.usedBy), gt(invites.expiresAt, Date.now())))
	)[0];
	if (!invite) return { ok: false, reason: 'invite_invalid' };
	if (invite.createdBy === userId) return { ok: false, reason: 'self' };

	// Claim atomically so a link can only ever be used once.
	const claimed = await db
		.update(invites)
		.set({ usedBy: userId })
		.where(and(eq(invites.code, code), isNull(invites.usedBy)))
		.returning({ createdBy: invites.createdBy });
	if (claimed.length === 0) return { ok: false, reason: 'invite_invalid' };

	const friendId = claimed[0].createdBy;
	const [userA, userB] = friendId < userId ? [friendId, userId] : [userId, friendId];
	await db.insert(friendships).values({ userA, userB, createdAt: Date.now() }).onConflictDoNothing();
	return { ok: true, friendId };
}

export async function listFriends(
	env: AppEnv,
	userId: string
): Promise<{ id: string; displayName: string; avatarUrl: string | null; streak: number }[]> {
	const db = getDb(env);
	const rows = await db
		.select({ a: friendships.userA, b: friendships.userB })
		.from(friendships)
		.where(or(eq(friendships.userA, userId), eq(friendships.userB, userId)));
	const out = [];
	for (const r of rows) {
		const id = r.a === userId ? r.b : r.a;
		const u = (await db.select().from(users).where(eq(users.id, id)))[0];
		if (!u) continue;
		out.push({
			id,
			displayName: u.displayName,
			avatarUrl: u.avatarUrl,
			streak: (await getStreak(env, id)).current
		});
	}
	return out.sort((x, y) => x.displayName.localeCompare(y.displayName)); // by name, never by streak
}

export async function unfriend(db: Db, userId: string, friendId: string): Promise<void> {
	const [userA, userB] = userId < friendId ? [userId, friendId] : [friendId, userId];
	await db.delete(friendships).where(and(eq(friendships.userA, userA), eq(friendships.userB, userB)));
}

export async function friendProfile(db: Db, viewerId: string, friendId: string) {
	if (!(await areFriends(db, viewerId, friendId))) return null;
	const u = (await db.select().from(users).where(eq(users.id, friendId)))[0];
	return u ? { id: u.id, displayName: u.displayName, avatarUrl: u.avatarUrl } : null;
}
