import { clear, createStore, del, get, set, values } from 'idb-keyval';
import { buildItemUpload } from '#lib/capture/submit';
import type { ItemDTO, NewItemMeta } from '#lib/shared/types';

export type QueuedItem = {
	meta: NewItemMeta;
	files: { front: Blob; back: Blob | null; thumb: Blob };
	attempts: number;
	lastError: string | null;
	failed: boolean;
};

export const queueStore = createStore('cb-queue', 'items');
let inflight: Promise<{ uploaded: ItemDTO[]; remaining: number }> | null = null;

export async function enqueueItem(
	entry: Omit<QueuedItem, 'attempts' | 'lastError' | 'failed'>
): Promise<void> {
	await set(entry.meta.id, { ...entry, attempts: 0, lastError: null, failed: false }, queueStore);
}

export async function pendingItems(): Promise<QueuedItem[]> {
	const all = await values<QueuedItem>(queueStore);
	return all.sort((a, b) => a.meta.capturedAt - b.meta.capturedAt);
}

/** Items the server turned down. They stay on this device until retried or discarded. */
export async function failedItems(): Promise<QueuedItem[]> {
	return (await pendingItems()).filter((e) => e.failed);
}

async function run(fetchFn: typeof fetch) {
	const uploaded: ItemDTO[] = [];
	for (const entry of await pendingItems()) {
		if (entry.failed) continue;
		const body = buildItemUpload(entry.meta, entry.files);
		let res: Response;
		try {
			res = await fetchFn('/api/items', { method: 'POST', body });
		} catch {
			await set(entry.meta.id, { ...entry, attempts: entry.attempts + 1 }, queueStore);
			break;
		}
		if (res.status === 200 || res.status === 201) {
			uploaded.push(((await res.json()) as { item: ItemDTO }).item);
			await del(entry.meta.id, queueStore);
		} else if (res.status === 401) {
			break;
		} else if (res.status >= 400 && res.status < 500) {
			let msg = `Upload rejected (${res.status})`;
			try {
				msg = ((await res.json()) as { message?: string }).message ?? msg;
			} catch {
				/* keep default */
			}
			await set(entry.meta.id, { ...entry, failed: true, lastError: msg }, queueStore);
		} else {
			await set(entry.meta.id, { ...entry, attempts: entry.attempts + 1, lastError: `Server error ${res.status}` }, queueStore);
			break;
		}
	}
	return { uploaded, remaining: (await pendingItems()).length };
}

/** Uploads queued items oldest first. A call made during a run waits for it, then runs again to pick up newer entries. */
export function flushQueue(fetchFn: typeof fetch = fetch): Promise<{ uploaded: ItemDTO[]; remaining: number }> {
	if (inflight) {
		// Entries queued after the running pass read its list need another pass.
		return inflight.then(() => flushQueue(fetchFn));
	}
	inflight = run(fetchFn).finally(() => {
		inflight = null;
	});
	return inflight;
}

/** Tries a rejected item again, along with anything else that is waiting. */
export async function retryItem(id: string, fetchFn: typeof fetch = fetch): Promise<{ uploaded: ItemDTO[]; remaining: number }> {
	const entry = await get<QueuedItem>(id, queueStore);
	if (entry) await set(id, { ...entry, failed: false, lastError: null }, queueStore);
	return flushQueue(fetchFn);
}

/** Deletes a rejected item for good. Items still waiting to upload are left alone. */
export async function discardItem(id: string): Promise<void> {
	const entry = await get<QueuedItem>(id, queueStore);
	if (entry?.failed) await del(id, queueStore);
}

/** Forgets everything waiting to upload (used on logout so it never lands in the next account). */
export async function clearQueue(): Promise<void> {
	await clear(queueStore);
}

/**
 * Flushes now, when the browser comes back online, and when the tab becomes visible.
 * `onFailed` gets every rejected item still on this device, after any flush that leaves some.
 */
export function startQueueSync(
	onUploaded: (items: ItemDTO[]) => void,
	onFailed?: (items: QueuedItem[]) => void
): () => void {
	const flush = async () => {
		const { uploaded } = await flushQueue();
		if (uploaded.length) onUploaded(uploaded);
		const failed = await failedItems();
		if (failed.length) onFailed?.(failed);
	};
	const onVisible = () => {
		if (document.visibilityState === 'visible') void flush();
	};
	void flush();
	window.addEventListener('online', flush);
	document.addEventListener('visibilitychange', onVisible);
	return () => {
		window.removeEventListener('online', flush);
		document.removeEventListener('visibilitychange', onVisible);
	};
}

