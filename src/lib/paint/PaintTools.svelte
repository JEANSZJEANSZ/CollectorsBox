<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';
	import type { PaintSession } from './PaintSession.svelte.ts';
	import { ROLLERS, TRAY } from './wall';

	let { paint, onback }: { paint: PaintSession; onback: () => void } = $props();

	const wall = $derived(paint.walls[paint.facing ?? 'back']);
	const own = $derived(!TRAY.some((t) => t.color === paint.color));
	/** The last colour picked by hand, so it stays on the tray after using another. */
	let mixed = $state('#7fb7a8');
	$effect(() => {
		if (own) mixed = paint.color;
	});
</script>

<div class="tools" role="group" aria-label="Painting">
	<div class="row">
		<button class="act back" onclick={onback} aria-label="Back to choices"><Icon name="chevron-left" /></button>
		<button class="act" onclick={() => (paint.facing = paint.facing === 'back' ? 'side' : 'back')}><Icon name="turn" size={18} />Other wall</button>
		<button class="act" onclick={() => wall.undo()} disabled={!wall.canUndo}><Icon name="undo" size={18} />Undo</button>
		<button class="act" onclick={() => wall.clear()} disabled={!wall.hasPaint}>Start fresh</button>
	</div>
	{#if wall.status === 'failed'}
		<p class="note" role="alert">Couldn't load your paint. <button class="btn plain" onclick={() => paint.retry()}>Try again</button></p>
	{:else if wall.status === 'loading'}
		<p class="note" role="status">Fetching your paint…</p>
	{/if}
	<div class="tray">
		<div class="pots" role="radiogroup" aria-label="Paint colour">
			{#each TRAY as t (t.color)}
				<label class="pot" title={t.label}>
					<input type="radio" name="paint-colour" value={t.color} checked={paint.color === t.color} onchange={() => (paint.color = t.color)} aria-label={t.label} />
					<span style:background={t.color}></span>
				</label>
			{/each}
		</div>
		<label class="pot any" class:own title="Any colour">
			<input type="color" value={mixed} onclick={() => (paint.color = mixed)} oninput={(e) => (paint.color = e.currentTarget.value)} aria-label="Any colour" />
			<span style:--mixed={mixed}></span>
		</label>
	</div>
	<div class="row widths" role="radiogroup" aria-label="Roller width">
		{#each ROLLERS as r (r.id)}
			<label class="width">
				<input type="radio" name="paint-roller" value={r.id} checked={paint.roller === r.id} onchange={() => (paint.roller = r.id)} />
				<span class="mark" style:width="{r.cm * 0.75}px"></span>{r.label}
			</label>
		{/each}
	</div>
</div>

<style>
	.tools { display: flex; flex-direction: column; gap: 0.4rem; overflow-y: auto; min-height: 0; }
	.row { display: flex; gap: 0.35rem; }
	.act { flex: 1 1 auto; display: inline-flex; align-items: center; justify-content: center; gap: 0.3rem; min-height: 2.75rem; padding: 0 0.45rem; border: 0; border-radius: 0.2rem; background: rgba(244, 234, 210, 0.6); font-size: 0.85rem; font-weight: 600; white-space: nowrap; }
	.act.back { flex: 0 0 2.75rem; padding: 0; }
	.act:disabled { opacity: 0.45; cursor: default; }
	.note { margin: 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; padding: 0.3rem 0.6rem; border-radius: 0.2rem; background: #f6d9cb; font-size: 0.9rem; }
	/* Thirteen pots in one grid: the twelve share it with the one for any colour. */
	.tray { display: grid; grid-template-columns: repeat(7, 1fr); }
	.pots { display: contents; }
	.pot { position: relative; display: grid; place-items: center; min-height: 2.75rem; cursor: pointer; }
	.pot input { position: absolute; z-index: 1; inset: 0; width: 100%; height: 100%; margin: 0; padding: 0; opacity: 0; cursor: pointer; }
	/* Dabs of paint, no two rows quite the same shape. */
	.pot span { width: 2.15rem; height: 2.15rem; border-radius: 52% 48% 45% 55% / 48% 55% 45% 52%; box-shadow: inset 0 -3px 4px rgba(50, 26, 10, 0.18), inset 0 2px 2px rgba(255, 255, 255, 0.35), 0 1px 3px rgba(50, 26, 10, 0.45); }
	.pot:nth-child(even) span { border-radius: 46% 54% 53% 47% / 54% 46% 54% 46%; rotate: 20deg; }
	.any span { background: radial-gradient(circle, var(--mixed) 0 48%, transparent 50%), conic-gradient(#c9704a, #efcf86, #a9bb8b, #9fc3d3, #b3a3c9, #dfa493, #c9704a); }
	.pot:has(input:checked) span, .pot.own span { outline: 3px solid var(--slip); box-shadow: 0 0 0 5px var(--ink); scale: 0.88; }
	.width { flex: 1; position: relative; display: flex; align-items: center; justify-content: center; gap: 0.45rem; min-height: 2.75rem; border-radius: 0.2rem; font-size: 0.85rem; cursor: pointer; }
	.width input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
	.width:has(input:checked) { background: var(--slip); font-weight: 700; box-shadow: 0 1px 3px rgba(50, 26, 10, 0.35); }
	.mark { height: 0.7rem; border-radius: 0.2rem; background: var(--thread); }
	.act:focus-visible, .pot:has(input:focus-visible), .width:has(input:focus-visible) { outline: 3px solid var(--ink); outline-offset: -2px; border-radius: 0.2rem; }
</style>
