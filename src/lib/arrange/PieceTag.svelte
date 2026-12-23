<script lang="ts">
	import { onDestroy } from 'svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import type { Arranger } from './Arranger.svelte.ts';

	let { arrange, cover }: { arrange: Arranger; /** Pixels at the bottom hidden by the panel. */ cover: number } = $props();
	const id = $derived(arrange.selected);
	const piece = $derived(id && arrange.piece(id));
	let width = $state(0);
	let height = $state(0);
	let screen = $state({ w: innerWidth, h: innerHeight });

	const GAP = 10;
	const TOP = 60;
	const place = $derived.by(() => {
		const t = arrange.tag;
		if (!t) return null;
		const lowest = screen.h - cover - height - GAP;
		const above = t.top - height - GAP;
		// Above the piece, or below it when there is no room above.
		const y = above >= TOP ? above : t.bottom + GAP;
		return { x: Math.min(screen.w - width - 8, Math.max(8, t.x - width / 2)), y: Math.min(lowest, Math.max(TOP, y)) };
	});

	/** A tap turns a little; holding keeps on turning. */
	let timer: ReturnType<typeof setTimeout> | undefined;
	function hold(way: 1 | -1) {
		arrange.remember();
		arrange.turn(way * 15);
		clearTimeout(timer);
		const more = () => {
			arrange.turn(way * 3);
			timer = setTimeout(more, 40);
		};
		timer = setTimeout(more, 350);
	}
	const release = () => clearTimeout(timer);
	onDestroy(release);
	function key(e: MouseEvent, way: 1 | -1) {
		if (e.detail !== 0) return; // a pointer has already done it
		arrange.remember();
		arrange.turn(way * 15);
	}
</script>

<svelte:window onresize={() => (screen = { w: innerWidth, h: innerHeight })} onpointerup={release} onpointercancel={release} onblur={release} />

{#if piece && place && !arrange.held}
	<div class="tag-row" role="group" aria-label={piece.label} bind:offsetWidth={width} bind:offsetHeight={height} style:translate="{place.x}px {place.y}px" style:visibility={width ? 'visible' : 'hidden'}>
		<!-- Pictures stay upright. -->
		{#if piece.kind !== 'wall'}
			<button class="b" onpointerdown={() => hold(1)} onclick={(e) => key(e, 1)} aria-label="Turn left"><Icon name="rotate-left" /></button>
			<button class="b" onpointerdown={() => hold(-1)} onclick={(e) => key(e, -1)} aria-label="Turn right"><Icon name="rotate-right" /></button>
		{/if}
		<button class="b words" onclick={() => arrange.away()}><Icon name="basket" size={18} />Put away</button>
	</div>
{/if}

<style>
	.tag-row { position: absolute; left: 0; top: 0; display: flex; border-radius: 0.45rem; background: var(--linen); color: var(--ink); box-shadow: var(--lift); touch-action: manipulation; user-select: none; -webkit-user-select: none; }
	.tag-row::after { content: ''; position: absolute; inset: 3px; border: 1.5px dashed var(--thread); border-radius: 0.3rem; opacity: 0.8; pointer-events: none; }
	.b { display: inline-flex; align-items: center; justify-content: center; gap: 0.35rem; min-width: 2.9rem; min-height: 2.9rem; padding: 0; border: 0; background: none; -webkit-touch-callout: none; }
	.words { padding: 0 0.9rem 0 0.6rem; font-weight: 700; font-size: 0.9rem; white-space: nowrap; }
	.b + .b { border-left: 1.5px dashed rgba(163, 85, 47, 0.45); }
	.b:focus-visible { outline: 3px solid var(--ink); outline-offset: -4px; border-radius: 0.3rem; }
</style>
