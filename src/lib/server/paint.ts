import type { AppEnv } from './env';

const paintKey = (userId: string, id: string) => `u/${userId}/paint/${id}.webp`; // matches paintUrl

/** Stores one wall's picture under a new id. An id's picture never changes, so it can be cached for good. */
export async function putPaint(env: AppEnv, userId: string, bytes: ArrayBuffer): Promise<string> {
	const id = crypto.randomUUID();
	await env.BUCKET.put(paintKey(userId, id), bytes, { httpMetadata: { contentType: 'image/webp' } });
	return id;
}

export async function deletePaint(env: AppEnv, userId: string, ids: string[]): Promise<void> {
	if (ids.length > 0) await env.BUCKET.delete(ids.map((id) => paintKey(userId, id)));
}

export async function paintExists(env: AppEnv, userId: string, id: string): Promise<boolean> {
	return (await env.BUCKET.head(paintKey(userId, id))) !== null;
}
