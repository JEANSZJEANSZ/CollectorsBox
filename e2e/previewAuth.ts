import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { BrowserContext } from '@playwright/test';
import { getPlatformProxy } from 'wrangler';

/**
 * The production build has no dev login (that is the point), so the PWA test makes its users
 * straight in the local D1 the preview server uses and hands the browser a real session cookie.
 */
export async function withLocalDb<T>(fn: (db: D1Database) => Promise<T>): Promise<T> {
	const proxy = await getPlatformProxy<{ DB: D1Database }>({ persist: true });
	try {
		return await fn(proxy.env.DB);
	} finally {
		await proxy.dispose();
	}
}

export async function makeSignedInUser(context: BrowserContext, name: string, baseURL: string) {
	const id = randomUUID();
	const token = randomBytes(20).toString('hex').slice(0, 32);
	const sessionId = createHash('sha256').update(token).digest('hex');
	await withLocalDb(async (db) => {
		await db
			.prepare('INSERT INTO users (id, google_sub, email, display_name, created_at) VALUES (?, ?, ?, ?, ?)')
			.bind(id, `pw:${id}`, `${name}@t.test`, name, Date.now())
			.run();
		await db
			.prepare('INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)')
			.bind(sessionId, id, Date.now() + 86_400_000)
			.run();
	});
	await context.addCookies([{ name: 'cb_session', value: token, url: baseURL, httpOnly: true, sameSite: 'Lax' }]);
	return id;
}

export async function makeFriendsInDb(a: string, b: string) {
	const [x, y] = a < b ? [a, b] : [b, a];
	await withLocalDb((db) =>
		db.prepare('INSERT INTO friendships (user_a, user_b, created_at) VALUES (?, ?, ?)').bind(x, y, Date.now()).run()
	);
}
