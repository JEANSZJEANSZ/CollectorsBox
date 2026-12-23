<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '$app/env';
	import { PaintSession } from '#lib/paint/PaintSession.svelte.ts';
	import { ScanFiles } from '#lib/scan/ScanFiles';
	import { DeskStore } from '#lib/scene/desk.svelte.ts';
	import InspectView from '#lib/scene/InspectView.svelte';
	import type { View } from '#lib/scene/view';
	import YearSwitcher from '#lib/scene/YearSwitcher.svelte';
	import type { ItemDTO } from '#lib/shared/types';
	import Icon from '#lib/ui/Icon.svelte';
	import SoundButton from '#lib/sound/SoundButton.svelte';

	let { data } = $props();

	// Read-only: their moves stay on this screen and are never saved to the owner's desk.
	const store = untrack(() => (data.unavailable ? null : new DeskStore(data.items, { readOnly: true })));
	const paint = untrack(() => (browser && !data.unavailable ? new PaintSession(data.owner.id, data.decor.paint) : undefined));
	const scans = untrack(() => (data.unavailable ? undefined : new ScanFiles(data.owner.id)));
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
	<main class="gone cloth-page">
		<p class="slip">This desk isn't available.</p>
		<a class="btn" href="/">Back to my desk</a>
	</main>
{:else}
	{#await scenePromise}
		<div class="loading cloth-page"><p class="slip">Setting up the desk…</p></div>
	{:then { default: Scene }}
		<Scene
			{store}
			decor={data.decor}
			saver={null}
			{paint}
			{scans}
			bind:view
			streak={data.streak.current}
			onInspect={(i: ItemDTO) => (inspecting = i)}
			ontrash={() => {}}
			ontrashopen={() => {}}
			oncalendar={() => say(`Longest: ${data.streak.longest} days`)}
			ontoast={say}
		/>
	{:catch}
		<div class="loading cloth-page"><p class="slip">The desk couldn't load. Refresh to try again.</p></div>
	{/await}

	<header class="top">
		<a class="patch" href="/friends" aria-label="Back to friends"><Icon name="arrow-left" /></a>
		<h1 class="strip">{data.owner.displayName}'s desk</h1>
		{#if view === 'desk'}
			<button class="patch" onclick={() => (view = 'room')} aria-label="See the whole room"><Icon name="home" /></button>
		{:else}
			<span class="spacer"></span>
		{/if}
	</header>
	<SoundButton />
	<div class="yearbar"><YearSwitcher {store} /></div>
	<div class="bottom"><a class="btn" href="/">Back to my desk</a></div>

	{#if inspecting}
		<InspectView item={inspecting} owner={false} onclose={() => (inspecting = null)} onedited={() => {}} />
	{/if}
	{#if toast}<p class="slip toast" role="status">{toast}</p>{/if}
{/if}

<style>
	.gone, .loading { position: fixed; inset: 0; display: grid; place-content: center; justify-items: center; gap: 1rem; }
	.top { position: fixed; top: 0; left: 0; right: 0; display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; padding: max(0.75rem, env(safe-area-inset-top)) 0.75rem 0; z-index: 10; pointer-events: none; }
	.top > * { pointer-events: auto; }
	h1 { min-width: 0; }
	.spacer { width: 2.75rem; }
	.yearbar { position: fixed; top: calc(max(0.75rem, env(safe-area-inset-top)) + 3.4rem); left: 0; right: 0; display: flex; justify-content: center; z-index: 10; pointer-events: none; }
	.yearbar > :global(*) { pointer-events: auto; }
	.bottom { position: fixed; left: 0; right: 0; bottom: max(1rem, env(safe-area-inset-bottom)); display: flex; justify-content: center; z-index: 10; pointer-events: none; }
	.bottom .btn { pointer-events: auto; min-height: 3.1rem; }
</style>
