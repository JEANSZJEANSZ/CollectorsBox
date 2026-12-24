<script lang="ts">
	import { Canvas } from '@threlte/core';
	import { NeutralToneMapping } from 'three';
	import { fade } from 'svelte/transition';
	import type { Arranger } from '#lib/arrange/Arranger.svelte.ts';
	import PieceTag from '#lib/arrange/PieceTag.svelte';
	import type { PaintSession } from '#lib/paint/PaintSession.svelte.ts';
	import type { ScanFiles } from '#lib/scan/ScanFiles';
	import type { ItemDTO } from '#lib/shared/types';
	import { BACKDROPS, DEFAULT_DECOR, type Decor } from '#lib/shared/decor';
	import { boxLabel, monthKeys } from './constants';
	import type { DeskStore } from './desk.svelte';
	import type { LayoutSaver } from './layoutSaver';
	import Icon from '#lib/ui/Icon.svelte';
	import { Look } from './look.svelte.ts';
	import SceneContent from './SceneContent.svelte';
	import type { View } from './view';

	let {
		store,
		decor = DEFAULT_DECOR,
		saver,
		streak,
		view = $bindable('room'),
		cover = 0,
		paint,
		arrange,
		scans,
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
		/** The paint on the walls, and which wall is being painted. */
		paint?: PaintSession;
		/** Moving furniture about. */
		arrange?: Arranger;
		/** Where the scanned things in the room come from. */
		scans?: ScanFiles;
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

	const painting = $derived(!!paint?.facing);
	const arranging = $derived(!!arrange?.on);
	const look = new Look();
	let surface = $state<HTMLElement>();
	let room = $state<'loading' | 'ready' | 'failed'>('loading');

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
			{look}
			{cover}
			{paint}
			{arrange}
			{scans}
			{surface}
			onready={() => (room = 'ready')}
			onfail={() => (room = 'failed')}
			onrest={() => saver?.schedule()}
			onopenbox={openBox}
			oninspect={onInspect}
			{ontrash}
			{ontrashopen}
			{oncalendar}
		/>
	</Canvas>
	{#if room !== 'ready'}
		<div class="veil" style:background={BACKDROPS[decor.backdrop].day} out:fade={{ duration: 500 }}>
			{#if room === 'loading'}
				<p class="slip">Setting up the room…</p>
			{:else}
				<p class="slip" role="alert">The room couldn't load.</p>
				<button class="btn" onclick={() => location.reload()}>Try again</button>
			{/if}
		</div>
	{:else if view === 'room' && cover === 0 && !painting && !arranging && !look.away}
		<button class="enter" data-look onpointerdown={(e) => (from = { x: e.clientX, y: e.clientY })} onclick={enter}>
			<span class="slip">Tap to sit at the desk</span>
		</button>
	{/if}
	<!-- Takes every touch while painting or arranging, so boxes and keepsakes can't be tapped by accident. -->
	{#if painting}<div class="surface" data-testid="paint-surface" bind:this={surface}></div>{/if}
	{#if arrange && arranging}
		<div class="surface moving" data-look data-testid="arrange-surface" bind:this={surface}></div>
		<PieceTag {arrange} {cover} />
	{/if}
	{#if look.away && !painting}
		<button class="patch whole" onclick={() => look.home()} aria-label="Zoom back out"><Icon name="zoom-out" /></button>
	{/if}
	<!-- Accessible list of boxes: the same action as tapping a box on the shelf. -->
	<ul class="boxes" inert={painting || arranging}>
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
	/* Across from the sound button. */
	.whole { position: absolute; z-index: 11; top: calc(max(0.75rem, env(safe-area-inset-top)) + 3.4rem); left: 0.75rem; transform: rotate(-1.2deg); }
	.veil { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 0.75rem; }
	.surface { position: absolute; inset: 0; touch-action: none; cursor: crosshair; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
	.moving { cursor: default; }
	.enter { position: absolute; inset: 0; border: 0; padding: 0; background: none; cursor: pointer; touch-action: none; -webkit-tap-highlight-color: transparent; }
	.enter span { position: absolute; left: 50%; bottom: calc(max(1rem, env(safe-area-inset-bottom)) + 4.6rem); transform: translateX(-50%) rotate(-1deg); white-space: nowrap; font-size: 0.95rem; }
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
