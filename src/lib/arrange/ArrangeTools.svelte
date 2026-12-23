<script lang="ts">
	import type { Decor } from '#lib/shared/decor';
	import { basket, PIECES, PIECE_IDS, type PieceId, type Surface } from '#lib/shared/pieces';
	import PieceThumb from '#lib/scene/PieceThumb.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import type { Arranger } from './Arranger.svelte.ts';

	let { arrange, decor, onback }: { arrange: Arranger; decor: Decor; onback: () => void } = $props();

	const KINDS = ['floor', 'small', 'wall', 'beam'];
	const inside = $derived(basket(decor).sort((a, b) => KINDS.indexOf(PIECES[a].kind) - KINDS.indexOf(PIECES[b].kind)));
	const about = $derived(PIECE_IDS.filter((id) => arrange.places[id]));
	const id = $derived(arrange.selected);
	const moved = $derived(Object.values(decor.layout).some((spot) => spot));
	const ON: Record<Surface, string> = { desk: 'Desk', sill: 'Windowsill', table: 'Side table', floor: 'Floor', back: 'Back wall', side: 'Window wall', beam: 'Beam' };
	const could = $derived(id && !arrange.held ? arrange.surfaces(id) : []);
</script>

<div class="tools" role="group" aria-label="Arranging">
	<div class="row">
		<button class="act back" onclick={onback} aria-label="Back to choices"><Icon name="chevron-left" /></button>
		<button class="act" onclick={() => (arrange.near = !arrange.near)} aria-label={arrange.near ? 'Whole room' : 'Desk up close'}><Icon name={arrange.near ? 'home' : 'search'} size={18} />{arrange.near ? 'Room' : 'Desk'}</button>
		<button class="act" onclick={() => arrange.undo()} disabled={!arrange.canUndo}><Icon name="undo" size={18} />Undo</button>
		<button class="act" onclick={() => arrange.reset()} disabled={!moved}>Put all back</button>
	</div>
	<div class="row">
		<label class="pick">
			<select aria-label="Piece" value={id ?? ''} onchange={(e) => (arrange.selected = (e.currentTarget.value || null) as PieceId | null)}>
				<option value="">Touch one, or pick here</option>
				{#each about as p (p)}<option value={p}>{PIECES[p].label}</option>{/each}
			</select>
		</label>
		{#if id && could.length > 1}
			<label class="pick">
				<select aria-label="Place on" value={arrange.places[id]?.on} onchange={(e) => arrange.moveOnto(e.currentTarget.value as Surface)}>
					{#each could as on (on)}<option value={on}>On: {ON[on].toLowerCase()}</option>{/each}
				</select>
			</label>
		{/if}
	</div>
	<div class="basket" role="group" aria-label="Basket">
		<p class="lid"><Icon name="basket" size={18} />{inside.length ? 'In the basket. Touch something to take it out.' : 'Drag things where you like. What you put away waits here.'}</p>
		{#if inside.length}
			<div class="things">
				{#each inside as p (p)}
					<button class="thing" onclick={() => arrange.back(p)} aria-label="Take out {PIECES[p].label}"><PieceThumb id={p} />{PIECES[p].label}</button>
				{/each}
			</div>
		{/if}
	</div>
</div>

<style>
	.tools { display: flex; flex-direction: column; gap: 0.45rem; overflow-y: auto; min-height: 0; }
	.row { display: flex; gap: 0.35rem; flex: none; }
	.act { flex: 1 1 auto; display: inline-flex; align-items: center; justify-content: center; gap: 0.35rem; min-height: 2.75rem; padding: 0 0.5rem; border: 0; border-radius: 0.2rem; background: rgba(244, 234, 210, 0.6); font-size: 0.88rem; font-weight: 600; white-space: nowrap; }
	.act.back { flex: 0 0 2.75rem; padding: 0; }
	.act:disabled { opacity: 0.45; cursor: default; }
	.pick { flex: 1 1 0; min-width: 0; }
	.pick select { width: 100%; min-height: 2.75rem; padding: 0 0.4rem; font-size: 1rem; }
	/* The buttons above stay put while the basket is looked through. */
	.basket { display: flex; flex-direction: column; flex: 1 1 auto; min-height: 2.9rem; max-height: 15rem; padding: 0 0.5rem; border-radius: 0.2rem; background: rgba(120, 80, 40, 0.14); overflow: hidden; }
	.basket:has(.things) { min-height: 7.6rem; }
	.lid { display: flex; align-items: center; gap: 0.45rem; flex: none; min-height: 1.9rem; margin: 0; font-size: 0.85rem; line-height: 1.2; }
	.basket:not(:has(.things)) .lid { flex: 1; }
	.things { display: grid; grid-template-columns: repeat(auto-fill, minmax(4.9rem, 1fr)); gap: 0.35rem; overflow-y: auto; padding: 0.1rem 0 0.5rem; }
	.thing { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 0.15rem; min-width: 0; min-height: 5.2rem; padding: 0.3rem 0.15rem; border: 0; border-radius: 0.2rem; background: var(--slip); box-shadow: 0 1px 2px rgba(50, 26, 10, 0.3); font-size: 0.78rem; font-weight: 600; line-height: 1.1; text-align: center; }
	.act:focus-visible, .thing:focus-visible, .pick select:focus-visible { outline: 3px solid var(--ink); outline-offset: -2px; }
</style>
