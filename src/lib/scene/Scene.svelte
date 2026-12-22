<script lang="ts">
	import { Canvas } from '@threlte/core';
	import { NeutralToneMapping } from 'three';
	import type { ItemDTO } from '#lib/shared/types';
	import { DEFAULT_DECOR, type Decor } from '#lib/shared/decor';
	import { boxLabel, monthKeys } from './constants';
	import type { DeskStore } from './desk.svelte';
	import type { LayoutSaver } from './layoutSaver';
	import SceneContent from './SceneContent.svelte';

	let {
		store,
		decor = DEFAULT_DECOR,
		saver,
		streak,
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

	export function openBox(monthKey: string) {
		const r = store.openBox(monthKey);
		if (r.leftInBox > 0) ontoast('Your desk is full. Put something back to make room.');
	}
</script>

<div class="stage">
	<!-- Neutral keeps wood warm and photos true; the default washes colours out. -->
	<Canvas dpr={[1, 2]} shadows toneMapping={NeutralToneMapping}>
		<SceneContent
			{store}
			{decor}
			{streak}
			onrest={() => saver?.schedule()}
			onopenbox={openBox}
			oninspect={onInspect}
			{ontrash}
			{ontrashopen}
			{oncalendar}
		/>
	</Canvas>
	<div class="vignette"></div>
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
		background: #efe0c8;
		touch-action: none;
	}
	.vignette {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: radial-gradient(ellipse 85% 70% at 50% 48%, transparent 55%, rgba(66, 30, 12, 0.3));
	}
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
