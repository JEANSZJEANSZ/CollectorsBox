<script lang="ts">
	import type { Decor } from '#lib/shared/decor';
	import { basket, PIECES, PIECE_IDS, type PieceId, type Surface } from '#lib/shared/pieces';
	import Icon from '#lib/ui/Icon.svelte';
	import type { Arranger } from './Arranger.svelte.ts';

	let { arrange, decor, onback }: { arrange: Arranger; decor: Decor; onback: () => void } = $props();

	const inside = $derived(basket(decor));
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
		<Icon name="basket" />
		{#each inside as p (p)}
			<button class="chip" onclick={() => arrange.back(p)} aria-label="Take out {PIECES[p].label}">{PIECES[p].label}</button>
		{:else}
			<span class="empty">Drag things where you like. What you put away waits here.</span>
		{/each}
	</div>
</div>

<style>
	.tools { display: flex; flex-direction: column; gap: 0.45rem; overflow-y: auto; min-height: 0; }
	.row { display: flex; gap: 0.35rem; }
	.act { flex: 1 1 auto; display: inline-flex; align-items: center; justify-content: center; gap: 0.35rem; min-height: 2.75rem; padding: 0 0.5rem; border: 0; border-radius: 0.2rem; background: rgba(244, 234, 210, 0.6); font-size: 0.88rem; font-weight: 600; white-space: nowrap; }
	.act.back { flex: 0 0 2.75rem; padding: 0; }
	.act:disabled { opacity: 0.45; cursor: default; }
	.pick { flex: 1 1 0; min-width: 0; }
	.pick select { width: 100%; min-height: 2.75rem; padding: 0 0.4rem; font-size: 1rem; }
	.basket { display: flex; align-items: center; gap: 0.45rem; min-height: 2.9rem; padding: 0 0.6rem; overflow-x: auto; border-radius: 0.2rem; background: rgba(120, 80, 40, 0.14); flex: none; }
	.basket > :global(svg) { flex: none; }
	.chip { flex: none; min-height: 2.75rem; padding: 0 0.7rem; border: 0; border-radius: 0.2rem; background: var(--slip); box-shadow: 0 1px 3px rgba(50, 26, 10, 0.35); font-size: 0.88rem; font-weight: 600; white-space: nowrap; }
	.empty { font-size: 0.85rem; line-height: 1.2; }
	.act:focus-visible, .chip:focus-visible, .pick select:focus-visible { outline: 3px solid var(--ink); outline-offset: -2px; }
</style>
