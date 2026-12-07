import { and, eq } from 'drizzle-orm';
import { getDb } from '../../src/lib/server/db/client';
import { friendships, items, users } from '../../src/lib/server/db/schema';
import { imageKeys } from '../../src/lib/server/images';
import type { AppEnv } from '../../src/lib/server/env';

export type ItemRow = typeof items.$inferSelect;

export async function makeUser(env: AppEnv, name: string): Promise<App.SessionUser> {
	const id = crypto.randomUUID();
	await getDb(env)
		.insert(users)
		.values({
			id,
			googleSub: `t:${id}`,
			email: `${name}@t.test`,
			displayName: name,
			createdAt: Date.now()
		});
	return { id, displayName: name, avatarUrl: null, timezone: 'UTC' };
}

export async function makeFriends(env: AppEnv, a: { id: string }, b: { id: string }) {
	const [userA, userB] = a.id < b.id ? [a.id, b.id] : [b.id, a.id];
	await getDb(env).insert(friendships).values({ userA, userB, createdAt: Date.now() });
}

export async function unmakeFriends(env: AppEnv, a: { id: string }, b: { id: string }) {
	const [userA, userB] = a.id < b.id ? [a.id, b.id] : [b.id, a.id];
	await getDb(env)
		.delete(friendships)
		.where(and(eq(friendships.userA, userA), eq(friendships.userB, userB)));
}

/** Inserts an item row and puts three small R2 objects for it. */
export async function makeItem(
	env: AppEnv,
	userId: string,
	overrides: Partial<ItemRow> = {}
): Promise<ItemRow> {
	const id = overrides.id ?? crypto.randomUUID();
	const keys = imageKeys(userId, id);
	for (const k of [keys.front, keys.back, keys.thumb]) {
		await env.BUCKET.put(k, new Uint8Array([1, 2, 3]), { httpMetadata: { contentType: 'image/webp' } });
	}
	const row: ItemRow = {
		id,
		userId,
		itemDate: '2026-12-06',
		monthKey: '2026-12',
		kind: 'card',
		title: null,
		note: null,
		tag: 'other',
		isPrivate: false,
		frontKey: keys.front,
		backKey: keys.back,
		thumbKey: keys.thumb,
		outline: null,
		widthMm: 56,
		heightMm: 140,
		capturedAt: Date.now(),
		capturedDay: '2026-12-06',
		createdAt: Date.now(),
		location: 'box',
		posX: null,
		posY: null,
		posZ: null,
		rot: null,
		layoutUpdatedAt: null,
		deletedAt: null,
		...overrides
	};
	await getDb(env).insert(items).values(row);
	return row;
}

type Handler = (event: never) => Promise<Response> | Response;

/** Calls a SvelteKit route handler with a minimal RequestEvent. */
export async function callRoute(
	handler: Handler,
	opts: {
		env: AppEnv;
		user: App.SessionUser | null;
		method?: string;
		params?: Record<string, string>;
		body?: BodyInit | null;
		url?: string;
		headers?: Record<string, string>;
	}
): Promise<Response> {
	(globalThis as Record<string, unknown>).__TEST_ENV__ = opts.env;
	const url = new URL(opts.url ?? 'http://localhost/');
	const request = new Request(url, {
		method: opts.method ?? 'GET',
		body: opts.body ?? null,
		headers: opts.headers
	});
	const event = {
		request,
		url,
		params: opts.params ?? {},
		locals: {
			user: opts.user,
			session: opts.user ? { id: 's', expiresAt: Date.now() + 1e9 } : null
		},
		cookies: { get: () => undefined, set() {}, delete() {} },
		fetch
	};
	try {
		return await handler(event as never);
	} catch (e) {
		// SvelteKit's error()/redirect() throw objects; map them to a Response for assertions.
		const err = e as { status?: number; body?: { message?: string }; location?: string };
		if (typeof err?.status === 'number') {
			return new Response(err.body?.message ?? '', {
				status: err.status,
				headers: err.location ? { location: err.location } : undefined
			});
		}
		throw e;
	}
}
