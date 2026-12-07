import type { LayoutUpdate } from '#lib/shared/types';

const BATCH = 100;

export interface LayoutSaver {
	schedule(): void;
	flushNow(): Promise<void>;
	dispose(): void;
}

function defaultPost(updates: LayoutUpdate[]) {
	return fetch('/api/layout', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ updates }),
		keepalive: true
	});
}

export function createLayoutSaver(opts: {
	drain: () => LayoutUpdate[];
	post?: (updates: LayoutUpdate[]) => Promise<Response>;
	debounceMs?: number;
}): LayoutSaver {
	const post = opts.post ?? defaultPost;
	const debounceMs = opts.debounceMs ?? 800;
	let timer: ReturnType<typeof setTimeout> | null = null;
	let carry = new Map<string, LayoutUpdate>();
	let running: Promise<void> = Promise.resolve();
	let disposed = false;

	function merge(list: LayoutUpdate[]) {
		for (const u of list) {
			const old = carry.get(u.id);
			if (!old || u.layoutUpdatedAt >= old.layoutUpdatedAt) carry.set(u.id, u);
		}
	}

	async function run() {
		merge(opts.drain());
		const all = [...carry.values()];
		carry = new Map();
		for (let i = 0; i < all.length; i += BATCH) {
			const chunk = all.slice(i, i + BATCH);
			let keep = true;
			try {
				const res = await post(chunk);
				// A batch the server rejected outright (not a sign-in or server problem) would be rejected forever.
				keep = !res.ok && !(res.status >= 400 && res.status < 500 && res.status !== 401);
			} catch {
				keep = true;
			}
			if (keep) merge(chunk);
		}
	}

	function flushNow() {
		if (timer) {
			clearTimeout(timer);
			timer = null;
		}
		running = running.then(run, run);
		return running;
	}

	function schedule() {
		if (disposed) return;
		if (timer) clearTimeout(timer);
		timer = setTimeout(() => {
			timer = null;
			void flushNow();
		}, debounceMs);
	}

	const onHide = () => {
		if (document.visibilityState === 'hidden') void flushNow();
	};
	const onPageHide = () => void flushNow();
	if (typeof document !== 'undefined') {
		document.addEventListener('visibilitychange', onHide);
		window.addEventListener('pagehide', onPageHide);
	}

	function dispose() {
		disposed = true;
		if (timer) clearTimeout(timer);
		timer = null;
		if (typeof document !== 'undefined') {
			document.removeEventListener('visibilitychange', onHide);
			window.removeEventListener('pagehide', onPageHide);
		}
	}

	return { schedule, flushNow, dispose };
}
