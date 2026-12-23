import { error } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { areFriends, canViewItem } from '#lib/server/access';
import { getDb, type Db } from '#lib/server/db/client';
import { items } from '#lib/server/db/schema';
import { getEnv } from '#lib/server/env';
import { IMAGE_FILES } from '#lib/server/images';
import type { RequestHandler } from './$types';

/** Files that belong to the room itself have no row of their own: they are the owner's, and their friends may see them. */
const ROOM_FILES: Record<string, string> = { paint: 'image/webp', scan: 'model/gltf-binary' };

async function canViewRoom(db: Db, viewerId: string, ownerId: string): Promise<'owner' | 'friend' | false> {
	if (viewerId === ownerId) return 'owner';
	return (await areFriends(db, viewerId, ownerId)) ? 'friend' : false;
}

async function canViewItemImage(db: Db, viewerId: string, ownerId: string, itemId: string, file: string) {
	if (!(IMAGE_FILES as readonly string[]).includes(file)) return false;
	const item = (await db.select().from(items).where(eq(items.id, itemId)))[0];
	if (!item || item.userId !== ownerId) return false;
	return canViewItem(db, viewerId, item);
}

export const GET: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) error(401, 'Sign in first');

	// key = u/{userId}/{itemId}/{file}, u/{userId}/paint/{id}.webp or u/{userId}/scan/{id}.glb
	const parts = params.key.split('/');
	if (parts.length !== 4 || parts[0] !== 'u') error(404, 'Not found');
	const [, userId, folder, file] = parts;

	const env = getEnv();
	const db = getDb(env);
	const roomType = Object.hasOwn(ROOM_FILES, folder) ? ROOM_FILES[folder] : null;
	const access =
		roomType
			? await canViewRoom(db, locals.user.id, userId)
			: await canViewItemImage(db, locals.user.id, userId, folder, file);
	if (!access) error(404, 'Not found');

	const object = await env.BUCKET.get(params.key);
	if (!object) error(404, 'Not found');

	const headers = new Headers({ 'content-type': roomType ?? 'image/webp', 'x-content-type-options': 'nosniff' });
	if (access === 'owner') {
		headers.set('cache-control', 'private, max-age=31536000, immutable');
		headers.set('x-cb-cacheable', '1');
	} else {
		headers.set('cache-control', 'private, no-store');
	}
	return new Response(object.body, { headers });
};
