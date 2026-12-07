<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { onMount } from 'svelte';
	import CaptureFlow from '#lib/capture/ui/CaptureFlow.svelte';
	import { startQueueSync } from '#lib/offline/queue';

	let { data } = $props();
	let capturing = $state(false);
	let toast = $state<string | null>(null);

	onMount(() => startQueueSync(() => void invalidateAll()));

	function saved(r: { id: string; monthKey: string } | { queued: true }) {
		capturing = false;
		if ('queued' in r) {
			toast = "Saved on your phone. It'll upload when you're back online.";
		} else {
			const month = new Date(`${r.monthKey}-01T00:00:00`).toLocaleString('en', { month: 'long' });
			toast = `Saved to ${month} box ✨`;
			void invalidateAll();
		}
		setTimeout(() => (toast = null), 4000);
	}
</script>

<!-- Temporary home: the cozy desk scene replaces this in the scene milestone. -->
<main>
	<h1>Collector's Box</h1>
	<p>Hi {data.user?.displayName}.</p>
	<button onclick={() => (capturing = true)}>📷 Snap something</button>
	<ul class="grid">
		{#each data.items as item (item.id)}
			<li><img src={item.thumbUrl} alt={item.title ?? item.tag} /><small>{item.itemDate}</small></li>
		{/each}
	</ul>
	<form method="POST" action="/logout"><button>Log out</button></form>
</main>

{#if capturing}<CaptureFlow onsaved={saved} onclose={() => (capturing = false)} />{/if}
{#if toast}<p class="toast" role="status">{toast}</p>{/if}

<style>
	.grid { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 0.75rem; }
	.grid li { display: grid; gap: 0.25rem; }
	img { width: 100%; border-radius: 6px; background: #eee; }
	.toast { position: fixed; left: 1rem; right: 1rem; bottom: 1rem; background: #2c211a; color: #f3ead8; padding: 0.75rem 1rem; border-radius: 0.75rem; text-align: center; z-index: 70; }
</style>
