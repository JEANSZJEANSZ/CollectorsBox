<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';
	import type { DeskStore } from './desk.svelte';
	let { store }: { store: DeskStore } = $props();
</script>

<div class="strip" role="group" aria-label="Year">
	<button onclick={() => store.year--} aria-label="Previous year"><Icon name="chevron-left" /></button>
	<span>{store.year}</span>
	<button onclick={() => store.year++} aria-label="Next year"><Icon name="chevron-right" /></button>
</div>

<style>
	.strip { gap: 0.35rem; padding: 0 0.4rem; }
	button { position: relative; z-index: 1; background: none; border: 0; display: grid; place-items: center; min-height: 2.5rem; padding: 0 0.35rem; }
	@media (max-width: 374px) {
		.strip { gap: 0; padding: 0 0.25rem; }
		button { padding: 0 0.2rem; }
	}
</style>
