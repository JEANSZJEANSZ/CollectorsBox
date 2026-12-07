<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';
	import type { DeskStore } from './desk.svelte';
	let { store }: { store: DeskStore } = $props();
</script>

<div class="years" role="group" aria-label="Year">
	<button onclick={() => store.year--} aria-label="Previous year"><Icon name="chevron-left" /></button>
	<span>{store.year}</span>
	<button onclick={() => store.year++} aria-label="Next year"><Icon name="chevron-right" /></button>
</div>

<style>
	.years { display: inline-flex; align-items: center; gap: 0.5rem; background: rgba(251, 244, 228, 0.92); color: #3a2a20; padding: 0.25rem 0.5rem; border-radius: 999px; font-weight: 700; }
	button { background: none; border: 0; display: grid; place-items: center; padding: 0.25rem 0.4rem; color: inherit; }
</style>
