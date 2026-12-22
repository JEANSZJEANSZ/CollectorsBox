<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';
	import { onDestroy, untrack } from 'svelte';
	import type { ItemDTO } from '#lib/shared/types';
	import { discardItem, failedItems, retryItem, type QueuedItem } from './queue';

	let {
		items,
		onchange,
		onuploaded,
		onclose
	}: {
		items: QueuedItem[];
		/** The rejected items that are left. */
		onchange: (items: QueuedItem[]) => void;
		onuploaded: (items: ItemDTO[]) => void;
		onclose: () => void;
	} = $props();

	let busy = $state<string | null>(null);
	let confirming = $state<string | null>(null);
	let note = $state<string | null>(null);

	// One object URL per thumbnail, for as long as the sheet is open.
	const urls = new Map<string, string>();
	function thumb(e: QueuedItem): string {
		let url = urls.get(e.meta.id);
		if (!url) urls.set(e.meta.id, (url = URL.createObjectURL(e.files.thumb)));
		return url;
	}
	function forget(id: string) {
		const url = urls.get(id);
		if (url) URL.revokeObjectURL(url);
		urls.delete(id);
	}
	onDestroy(() => [...urls.keys()].forEach(forget));

	const pretty = (date: string) => {
		const [y, m, d] = date.split('-').map(Number);
		return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
	};
	const name = (e: QueuedItem) => e.meta.title ?? pretty(e.meta.itemDate);

	async function refresh() {
		const left = await failedItems();
		const keep = new Set(left.map((e) => e.meta.id));
		for (const e of untrack(() => items)) if (!keep.has(e.meta.id)) forget(e.meta.id);
		onchange(left);
		return left;
	}

	async function retry(e: QueuedItem) {
		busy = e.meta.id;
		note = null;
		try {
			const { uploaded } = await retryItem(e.meta.id);
			const left = await refresh();
			if (uploaded.length) onuploaded(uploaded);
			if (left.some((x) => x.meta.id === e.meta.id)) note = "That didn't work this time. It's still safe on this device.";
			else if (!uploaded.some((x) => x.id === e.meta.id)) note = "No connection right now. It'll upload when you're back online.";
			else note = 'Uploaded. It\'s in its box now.';
		} catch {
			note = 'Something went wrong. Please try again.';
		} finally {
			busy = null;
		}
	}

	async function discard(e: QueuedItem) {
		busy = e.meta.id;
		note = null;
		try {
			await discardItem(e.meta.id);
			await refresh();
		} catch {
			note = 'Something went wrong. Please try again.';
		} finally {
			confirming = null;
			busy = null;
		}
	}
</script>

<div class="overlay" role="dialog" aria-label="Keepsakes that didn't upload">
	<div class="sheet hem">
		<header><h2>Didn't upload</h2><button class="x" onclick={onclose} aria-label="Close"><Icon name="close" /></button></header>
		{#if items.length === 0}
			<p>Nothing left to sort out here.</p>
		{:else}
			<ul>
				{#each items as e (e.meta.id)}
					<li>
						<img src={thumb(e)} alt="" />
						{#if confirming === e.meta.id}
							<span class="text">Discard <span class="name">{name(e)}</span> for good? This is the only copy.</span>
							<div class="actions">
								<button class="btn plain" onclick={() => (confirming = null)} disabled={busy !== null}>Keep it</button>
								<button class="btn" onclick={() => discard(e)} disabled={busy !== null}>Discard</button>
							</div>
						{:else}
							<span class="text name">{name(e)}</span>
							<div class="actions">
								<button class="btn plain" onclick={() => (confirming = e.meta.id)} disabled={busy !== null}>Discard</button>
								<button class="btn" onclick={() => retry(e)} disabled={busy !== null}>{busy === e.meta.id ? 'Trying…' : 'Try again'}</button>
							</div>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
		{#if note}<p role="status">{note}</p>{/if}
		{#if items.length}<small>These are only saved on this device for now.</small>{/if}
	</div>
</div>

<style>
	.overlay { position: fixed; inset: 0; z-index: 55; display: grid; align-items: end; background: rgba(43, 31, 22, 0.55); }
	.sheet { padding: 1.2rem 1.5rem max(1.5rem, env(safe-area-inset-bottom)); max-height: 70vh; overflow: auto; display: grid; gap: 0.75rem; max-width: 32rem; width: 100%; margin: 0 auto; box-sizing: border-box; }
	header { display: flex; justify-content: space-between; align-items: center; }
	h2, p { margin: 0; }
	.x { background: none; border: 0; color: inherit; padding: 0.5rem; margin: -0.5rem; display: grid; }
	ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 1rem; }
	li { display: grid; grid-template-columns: 3.5rem 1fr; gap: 0.5rem 0.75rem; align-items: center; }
	img { width: 3.5rem; height: 3.5rem; object-fit: cover; border-radius: 0.15rem; background: var(--slip); box-shadow: 0 1px 3px rgba(50, 26, 10, 0.4); }
	.text { min-width: 0; overflow-wrap: anywhere; }
	.name { font-weight: 700; }
	.actions { grid-column: 1 / -1; display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 0.5rem; }
	small { color: var(--soft); }
</style>
