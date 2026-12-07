<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';
	import { onMount } from 'svelte';
	import type { ItemDTO } from '#lib/shared/types';

	let { onrestore, onclose }: { onrestore: (item: ItemDTO) => void; onclose: () => void } = $props();
	let items = $state<ItemDTO[] | null>(null);
	let failed = $state(false);

	onMount(async () => {
		try {
			const res = await fetch('/api/trash');
			if (!res.ok) throw new Error();
			items = ((await res.json()) as { items: ItemDTO[] }).items;
		} catch {
			failed = true;
		}
	});

	async function restore(item: ItemDTO) {
		const res = await fetch(`/api/items/${item.id}/restore`, { method: 'POST' });
		if (!res.ok) return;
		const { item: back } = (await res.json()) as { item: ItemDTO };
		items = (items ?? []).filter((i) => i.id !== item.id);
		onrestore(back);
	}
</script>

<div class="overlay" role="dialog" aria-label="Trash">
	<div class="sheet">
		<header><h2>Trash</h2><button class="x" onclick={onclose} aria-label="Close"><Icon name="close" /></button></header>
		{#if failed}
			<p>Couldn't open the trash. Try again in a moment.</p>
		{:else if items === null}
			<p>Looking…</p>
		{:else if items.length === 0}
			<p>Nothing in the trash.</p>
		{:else}
			<ul>
				{#each items as item (item.id)}
					<li>
						<img src={item.thumbUrl} alt={item.title ?? item.tag} />
						<span>{item.title ?? item.itemDate}</span>
						<button onclick={() => restore(item)}>Restore</button>
					</li>
				{/each}
			</ul>
		{/if}
		<small>Items here are deleted for good after 30 days.</small>
	</div>
</div>

<style>
	.overlay { position: fixed; inset: 0; z-index: 55; display: grid; align-items: end; background: rgba(43, 31, 22, 0.55); }
	.sheet { background: #fbf4e4; color: #3a2a20; border-radius: 1.25rem 1.25rem 0 0; padding: 1rem 1.25rem 1.5rem; max-height: 70vh; overflow: auto; display: grid; gap: 0.75rem; max-width: 32rem; width: 100%; margin: 0 auto; box-sizing: border-box; }
	header { display: flex; justify-content: space-between; align-items: center; }
	h2 { margin: 0; }
	.x { background: none; border: 0; font-size: 1.2rem; }
	ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
	li { display: grid; grid-template-columns: 3rem 1fr auto; gap: 0.75rem; align-items: center; }
	img { width: 3rem; height: 3rem; object-fit: cover; border-radius: 0.4rem; background: #eee; }
	button:not(.x) { font: inherit; padding: 0.4rem 0.9rem; border-radius: 999px; border: 0; background: #d96b4a; color: #fff; }
	small { opacity: 0.7; }
</style>
