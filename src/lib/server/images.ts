export const IMAGE_FILES = ['front.webp', 'back.webp', 'thumb.webp'] as const;

/** The largest picture an upload may hold. */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/** Looks at the first 12 bytes, because a content type is only a claim. */
export function isWebp(bytes: Uint8Array): boolean {
	const s = (from: number, text: string) => [...text].every((c, i) => bytes[from + i] === c.charCodeAt(0));
	return bytes.length >= 12 && s(0, 'RIFF') && s(8, 'WEBP');
}

export function imageKeys(userId: string, itemId: string) {
	const base = `u/${userId}/${itemId}`;
	return { front: `${base}/front.webp`, back: `${base}/back.webp`, thumb: `${base}/thumb.webp` };
}

export function imageUrl(key: string): string {
	return `/api/images/${key}`;
}

export async function putImages(
	bucket: R2Bucket,
	keys: ReturnType<typeof imageKeys>,
	files: { front: Blob; back: Blob | null; thumb: Blob }
): Promise<void> {
	const opts = { httpMetadata: { contentType: 'image/webp' } };
	await bucket.put(keys.front, await files.front.arrayBuffer(), opts);
	await bucket.put(keys.thumb, await files.thumb.arrayBuffer(), opts);
	if (files.back) await bucket.put(keys.back, await files.back.arrayBuffer(), opts);
}

export async function deleteImages(
	bucket: R2Bucket,
	keys: ReturnType<typeof imageKeys>
): Promise<void> {
	await bucket.delete([keys.front, keys.back, keys.thumb]);
}
