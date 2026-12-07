import { error } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { canViewItem } from '#lib/server/access';
import { getDb } from '#lib/server/db/client';
import { items } from '#lib/server/db/schema';
import { getEnv } from '#lib/server/env';
import { IMAGE_FILES } from '#lib/server/images';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) error(401, 'Sign in first');

	// key = u/{userId}/{itemId}/{file}
	const parts = params.key.split('/');
	if (parts.length !== 4 || parts[0] !== 'u') error(404, 'Not found');
	const [, userId, itemId, file] = parts;
	if (!(IMAGE_FILES as readonly string[]).includes(file)) error(404, 'Not found');

	const env = getEnv();
	const db = getDb(env);
	const item = (await db.select().from(items).where(eq(items.id, itemId)))[0];
	if (!item || item.userId !== userId) error(404, 'Not found');
	const access = await canViewItem(db, locals.user.id, item);
	if (!access) error(404, 'Not found');

	const object = await env.BUCKET.get(params.key);
	if (!object) error(404, 'Not found');

	const headers = new Headers({ 'content-type': 'image/webp', 'x-content-type-options': 'nosniff' });
	if (access === 'owner') {
		headers.set('cache-control', 'private, max-age=31536000, immutable');
		headers.set('x-cb-cacheable', '1');
	} else {
		headers.set('cache-control', 'private, no-store');
	}
	return new Response(object.body, { headers });
};
