<script lang="ts">
	import { untrack } from 'svelte';
	import { DeskStore } from '#lib/scene/desk.svelte.ts';
	import InspectView from '#lib/scene/InspectView.svelte';
	import type { View } from '#lib/scene/view';
	import YearSwitcher from '#lib/scene/YearSwitcher.svelte';
	import type { ItemDTO } from '#lib/shared/types';
	import Icon from '#lib/ui/Icon.svelte';

	let { data } = $props();

	// Read-only: their moves stay on this screen and are never saved to the owner's desk.
	const store = untrack(() => (data.unavailable ? null : new DeskStore(data.items, { readOnly: true })));
	let inspecting = $state<ItemDTO | null>(null);
	let view = $state<View>('room');
	let toast = $state<string | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;
	function say(m: string) {
		clearTimeout(timer);
		toast = m;
		timer = setTimeout(() => (toast = null), 4000);
	}
	const scenePromise = data.unavailable ? null : import('#lib/scene/Scene.svelte');
</script>

<svelte:head><title>{data.unavailable ? "Collector's Box" : `${data.owner.displayName}'s desk - Collector's Box`}</title></svelte:head>

{#if data.unavailable || !store || !scenePromise}
	<main class="gone">
		<p>This desk isn't available.</p>
		<a class="pill" href="/">Back to my desk</a>
	</main>
{:else}
	{#await scenePromise}
		<div class="loading"><p>Setting up the desk…</p></div>
	{:then { default: Scene }}
		<Scene
			{store}
			decor={data.decor}
			saver={null}
			bind:view
			streak={data.streak.current}
			onInspect={(i: ItemDTO) => (inspecting = i)}
			ontrash={() => {}}
			ontrashopen={() => {}}
			oncalendar={() => say(`Longest: ${data.streak.longest} days`)}
			ontoast={say}
		/>
	{:catch}
		<div class="loading"><p>The desk couldn't load. Refresh to try again.</p></div>
	{/await}

	<header class="top">
		<a class="round" href="/friends" aria-label="Back to friends"><Icon name="arrow-left" /></a>
		<h1>{data.owner.displayName}'s desk</h1>
		{#if view === 'desk'}
			<button class="round" onclick={() => (view = 'room')} aria-label="See the whole room"><Icon name="home" /></button>
		{:else}
			<span class="spacer"></span>
		{/if}
	</header>
	<div class="yearbar"><YearSwitcher {store} /></div>
	<div class="bottom"><a class="pill" href="/">Back to my desk</a></div>

	{#if inspecting}
		<InspectView item={inspecting} owner={false} onclose={() => (inspecting = null)} onedited={() => {}} />
	{/if}
	{#if toast}<p class="toast" role="status">{toast}</p>{/if}
{/if}

<style>
	.gone, .loading { position: fixed; inset: 0; display: grid; place-content: center; justify-items: center; gap: 1rem; background: #efe0c8; color: #3a2a20; }
	.top { position: fixed; top: 0; left: 0; right: 0; display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; padding: max(0.75rem, env(safe-area-inset-top)) 0.75rem 0; z-index: 10; pointer-events: none; }
	.top > * { pointer-events: auto; }
	h1 { margin: 0; font-size: 1rem; background: rgba(251, 244, 228, 0.92); color: #3a2a20; padding: 0.5rem 1rem; border-radius: 999px; }
	.spacer { width: 2.5rem; }
	.yearbar { position: fixed; top: calc(max(0.75rem, env(safe-area-inset-top)) + 3.25rem); left: 0; right: 0; display: flex; justify-content: center; z-index: 10; pointer-events: none; }
	.yearbar > :global(*) { pointer-events: auto; }
	.round { width: 2.5rem; height: 2.5rem; display: grid; place-items: center; border-radius: 999px; background: rgba(251, 244, 228, 0.92); color: #3a2a20; text-decoration: none; border: 0; }
	.bottom { position: fixed; left: 0; right: 0; bottom: max(1rem, env(safe-area-inset-bottom)); display: flex; justify-content: center; z-index: 10; pointer-events: none; }
	.pill { pointer-events: auto; font: inherit; font-weight: 700; padding: 0.8rem 1.4rem; border-radius: 999px; background: #d96b4a; color: #fff; text-decoration: none; box-shadow: 0 6px 18px rgba(80, 40, 20, 0.35); }
	.toast { position: fixed; left: 1rem; right: 1rem; bottom: 5.5rem; margin: 0 auto; max-width: 26rem; background: #2c211a; color: #f3ead8; padding: 0.7rem 1rem; border-radius: 0.75rem; text-align: center; z-index: 70; }
</style>
