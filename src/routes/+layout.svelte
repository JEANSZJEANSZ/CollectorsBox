<script lang="ts">
	import type { LayoutProps } from './$types';

	import { onMount } from 'svelte';
	import '../lib/ui/craft/craft.css';

	let { children }: LayoutProps = $props();

	onMount(async () => {
		// Only exists in a production build; in dev the import resolves to a no-op.
		const { registerSW } = await import('virtual:pwa-register');
		registerSW({ immediate: true });
	});
</script>

<svelte:head>
	<link rel="icon" href="/icons/icon-192.png" />
</svelte:head>

{@render children()}
