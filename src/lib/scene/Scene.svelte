<script lang="ts">
	import { Canvas } from '@threlte/core';
	import { NeutralToneMapping } from 'three';
	import { fade } from 'svelte/transition';
	import type { ItemDTO } from '#lib/shared/types';
	import { BACKDROPS, DEFAULT_DECOR, type Decor } from '#lib/shared/decor';
	import { boxLabel, monthKeys } from './constants';
	import type { DeskStore } from './desk.svelte';
	import type { LayoutSaver } from './layoutSaver';
	import SceneContent from './SceneContent.svelte';
	import type { View } from './view';

	let {
		store,
		decor = DEFAULT_DECOR,
		saver,
		streak,
		view = $bindable('room'),
		cover = 0,
		onInspect,
		ontrash,
		ontrashopen,
		oncalendar,
		ontoast
	}: {
		store: DeskStore;
		decor?: Decor;
		saver: LayoutSaver | null;
		streak: number;
		view?: View;
		/** Pixels at the bottom hidden by a panel; the room is framed above it. */
		cover?: number;
		onInspect: (item: ItemDTO) => void;
		ontrash: (item: ItemDTO) => void;
		ontrashopen: () => void;
		oncalendar: () => void;
		ontoast: (message: string) => void;
	} = $props();

	const keys = $derived(monthKeys(store.year));
	const has = $derived(store.monthsWithItems(store.year));
	function count(key: string) {
		const n = store.items.filter((i) => i.monthKey === key).length;
		return n === 0 ? '' : `, ${n} ${n === 1 ? 'item' : 'items'}`;
	}

	let state = $state<'loading' | 'ready' | 'failed'>('loading');

	// A drag looks round the room; only a tap goes to the desk.
	let from = { x: 0, y: 0 };
	function enter(e: MouseEvent) {
		if (e.detail > 0 && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 8) return;
		view = 'desk';
	}

	export function openBox(monthKey: string) {
		view = 'desk';
		const r = store.openBox(monthKey);
		if (r.leftInBox > 0) ontoast('Your desk is full. Put something back to make room.');
	}
</script>

<div class="stage" style:background={BACKDROPS[decor.backdrop].day}>
	<!-- Neutral keeps wood warm and photos true; the default washes colours out. -->
	<Canvas dpr={[1, 2]} shadows toneMapping={NeutralToneMapping}>
		<SceneContent
			{store}
			{decor}
			{streak}
			{view}
			{cover}
			onready={() => (state = 'ready')}
			onfail={() => (state = 'failed')}
			onrest={() => saver?.schedule()}
			onopenbox={openBox}
			oninspect={onInspect}
			{ontrash}
			{ontrashopen}
			{oncalendar}
		/>
	</Canvas>
	{#if state !== 'ready'}
		<div class="veil" style:background={BACKDROPS[decor.backdrop].day} out:fade={{ duration: 500 }}>
			{#if state === 'loading'}
				<p>Setting up the room…</p>
			{:else}
				<p role="alert">The room couldn't load.</p>
				<button onclick={() => location.reload()}>Try again</button>
			{/if}
		</div>
	{:else if view === 'room' && cover === 0}
		<button class="enter" data-look onpointerdown={(e) => (from = { x: e.clientX, y: e.clientY })} onclick={enter}>
			<span>Tap to sit at the desk</span>
		</button>
	{/if}
	<!-- Accessible list of boxes: the same action as tapping a box on the shelf. -->
	<ul class="boxes">
		{#each keys as key (key)}
			<li>
				<button
					aria-label="Open {boxLabel(key)} box{count(key)}"
					aria-disabled={has.has(key) ? undefined : 'true'}
					onclick={() => has.has(key) && openBox(key)}>{boxLabel(key)}</button
				>
			</li>
		{/each}
	</ul>
	<span class="sr" data-testid="streak">{streak}</span>
</div>

<style>
	.stage {
		position: fixed;
		inset: 0;
		touch-action: none;
	}
	.veil { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 0.75rem; color: #3a2a20; }
	.veil p { margin: 0; padding: 0.6rem 1.1rem; border-radius: 999px; background: rgba(251, 244, 228, 0.92); }
	.veil button { font: inherit; font-weight: 700; min-height: 2.75rem; padding: 0 1.3rem; border: 0; border-radius: 999px; background: #b94f30; color: #fff; }
	.enter { position: absolute; inset: 0; border: 0; padding: 0; background: none; color: #3a2a20; font: inherit; cursor: pointer; touch-action: none; -webkit-tap-highlight-color: transparent; }
	.enter span { position: absolute; left: 50%; bottom: calc(max(1rem, env(safe-area-inset-bottom)) + 4.2rem); transform: translateX(-50%); white-space: nowrap; padding: 0.45rem 1rem; border-radius: 999px; background: rgba(251, 244, 228, 0.92); font-size: 0.9rem; }
	.enter:focus-visible { outline: 3px solid #3a2a20; outline-offset: -6px; }
	.boxes,
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
		margin: 0;
		padding: 0;
		list-style: none;
	}
</style>
