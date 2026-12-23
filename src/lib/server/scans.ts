import { parseGlb, uris } from '#lib/scan/glb';
import type { AppEnv } from './env';
import { ValidationError } from './validate';

const scanKey = (userId: string, id: string) => `u/${userId}/scan/${id}.glb`; // matches scanUrl

/** Reads the file itself, because a content type is only a claim. */
export function checkScan(bytes: Uint8Array): void {
	let json: unknown;
	try {
		({ json } = parseGlb(bytes));
	} catch (e) {
		throw new ValidationError(`scan: ${(e as Error).message}`);
	}
	// A friend's browser opens this file; it must have nowhere else to go.
	if (uris(json).length > 0) throw new ValidationError('scan: everything has to be inside the file');
}

/** Stores a scan under a new id. An id's file never changes, so it can be cached for good. */
export async function putScan(env: AppEnv, userId: string, bytes: ArrayBuffer): Promise<string> {
	const id = crypto.randomUUID();
	await env.BUCKET.put(scanKey(userId, id), bytes, { httpMetadata: { contentType: 'model/gltf-binary' } });
	return id;
}

export async function deleteScans(env: AppEnv, userId: string, ids: string[]): Promise<void> {
	if (ids.length > 0) await env.BUCKET.delete(ids.map((id) => scanKey(userId, id)));
}

export async function scanExists(env: AppEnv, userId: string, id: string): Promise<boolean> {
	return (await env.BUCKET.head(scanKey(userId, id))) !== null;
}
