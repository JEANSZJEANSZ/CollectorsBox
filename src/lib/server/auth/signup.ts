import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import type { Db } from '../db/client';
import { friendships, invites, users } from '../db/schema';

export interface GoogleProfile {
	sub: string;
	email: string;
	name: string;
	picture: string | null;
}

export type LoginResult =
	| { ok: true; userId: string; created: boolean }
	| { ok: false; reason: 'invite_required' | 'invite_invalid' };

export async function resolveLogin(
	db: Db,
	profile: GoogleProfile,
	inviteCode: string | null,
	ownerEmail: string
): Promise<LoginResult> {
	const existing = (await db.select().from(users).where(eq(users.googleSub, profile.sub)))[0];
	if (existing) return { ok: true, userId: existing.id, created: false };

	const userId = crypto.randomUUID();
	const newUser = {
		id: userId,
		googleSub: profile.sub,
		email: profile.email,
		displayName: profile.name,
		avatarUrl: profile.picture,
		createdAt: Date.now()
	};

	const [{ n }] = await db.select({ n: sql<number>`count(*)` }).from(users);
	if (n === 0 && ownerEmail && profile.email.toLowerCase() === ownerEmail.toLowerCase()) {
		await db.insert(users).values(newUser);
		return { ok: true, userId, created: true };
	}

	if (!inviteCode) return { ok: false, reason: 'invite_required' };

	// Claim the invite atomically before creating anything.
	const claimed = await db
		.update(invites)
		.set({ usedBy: userId })
		.where(
			and(eq(invites.code, inviteCode), isNull(invites.usedBy), gt(invites.expiresAt, Date.now()))
		)
		.returning({ createdBy: invites.createdBy });
	if (claimed.length === 0) return { ok: false, reason: 'invite_invalid' };

	const inviterId = claimed[0].createdBy;
	try {
		await db.insert(users).values(newUser);
		const [userA, userB] = inviterId < userId ? [inviterId, userId] : [userId, inviterId];
		await db.insert(friendships).values({ userA, userB, createdAt: Date.now() });
	} catch (e) {
		await db.update(invites).set({ usedBy: null }).where(eq(invites.code, inviteCode));
		throw e;
	}
	return { ok: true, userId, created: true };
}
