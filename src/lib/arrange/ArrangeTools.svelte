<script lang="ts">
	import type { Decor } from '#lib/shared/decor';
	import { basket, pieceIds, type PieceId, type Surface } from '#lib/shared/pieces';
	import { cleanName, isScan, MAX_NAME, SCAN_IDS } from '#lib/shared/scans';
	import Icon from '#lib/ui/Icon.svelte';
	import type { Arranger } from './Arranger.svelte.ts';

	let {
		arrange,
		decor,
		onscan,
		onback
	}: { arrange: Arranger; decor: Decor; /** Brings in something real; null when there is no place left for one. */ onscan: (() => void) | null; onback: () => void } = $props();

	const inside = $derived(basket(decor));
	const about = $derived(pieceIds(decor.scans).filter((id) => arrange.places[id]));
	const id = $derived(arrange.selected);
	const moved = $derived(Object.values(decor.layout).some((spot) => spot));
	const ON: Record<Surface, string> = { desk: 'Desk', sill: 'Windowsill', table: 'Side table', floor: 'Floor', back: 'Back wall', side: 'Window wall', beam: 'Beam' };
	const could = $derived(id && !arrange.held ? arrange.surfaces(id) : []);
	const nameOf = (p: PieceId) => arrange.piece(p)?.label ?? '';

	/** The chosen scan, which can be renamed and deleted. */
	const scan = $derived(id && isScan(id) ? id : null);
	let asking = $state<'name' | 'delete' | null>(null);
	let name = $state('');
	$effect(() => {
		void scan;
		asking = null; // the question was about the one before
	});
	function rename(e: SubmitEvent) {
		e.preventDefault();
		if (scan) arrange.rename(scan, cleanName(name));
		asking = null;
	}
	/** So a question can be answered straight away with the keyboard. */
	const focus = (el: HTMLElement) => el.focus({ preventScroll: true });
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
				{#each about as p (p)}<option value={p}>{nameOf(p)}</option>{/each}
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
	{#if scan && asking === 'name'}
		<form class="row" onsubmit={rename}>
			<label class="pick"><input aria-label="New name" bind:value={name} maxlength={MAX_NAME} required {@attach focus} /></label>
			<button class="act small">Save name</button>
			<button class="act small" type="button" onclick={() => (asking = null)}>Cancel</button>
		</form>
	{:else if scan && asking === 'delete'}
		<div class="row ask" role="alertdialog" aria-label="Delete {nameOf(scan)}?">
			<p>Delete {nameOf(scan)} for good?</p>
			<button class="act small" onclick={() => (asking = null)} {@attach focus}>Keep it</button>
			<button class="act small" onclick={() => arrange.remove(scan)}>Delete</button>
		</div>
	{:else if scan}
		<div class="row">
			<button class="act" onclick={() => ((name = nameOf(scan)), (asking = 'name'))}><Icon name="pencil" size={18} />Rename</button>
			<button class="act" onclick={() => (asking = 'delete')}><Icon name="trash" size={18} />Delete</button>
		</div>
	{/if}
	<div class="basket" role="group" aria-label="Basket">
		<Icon name="basket" />
		{#each inside as p (p)}
			<button class="chip" onclick={() => arrange.back(p)} aria-label="Take out {nameOf(p)}">{nameOf(p)}</button>
		{:else}
			<span class="empty">Drag things where you like. What you put away waits here.</span>
		{/each}
	</div>
	<button class="act real" onclick={() => onscan?.()} disabled={!onscan}><Icon name="scan" />{onscan ? 'Add something real' : `All ${SCAN_IDS.length} places for real things are taken`}</button>
</div>

<style>
	.tools { display: flex; flex-direction: column; gap: 0.45rem; overflow-y: auto; min-height: 0; }
	.row { display: flex; gap: 0.35rem; }
	.act { flex: 1 1 auto; display: inline-flex; align-items: center; justify-content: center; gap: 0.35rem; min-height: 2.75rem; padding: 0 0.5rem; border: 0; border-radius: 0.2rem; background: rgba(244, 234, 210, 0.6); font-size: 0.88rem; font-weight: 600; white-space: nowrap; }
	.act.back { flex: 0 0 2.75rem; padding: 0; }
	.act:disabled { opacity: 0.45; cursor: default; }
	.act.small { flex: none; padding: 0 0.7rem; }
	.act.real { flex: none; white-space: normal; background: var(--slip); box-shadow: 0 1px 3px rgba(50, 26, 10, 0.35); }
	.ask { align-items: center; }
	.ask p { flex: 1; min-width: 0; margin: 0; font: 600 0.92rem/1.2 var(--hand); overflow-wrap: anywhere; }
	.pick input { box-sizing: border-box; width: 100%; min-height: 2.75rem; padding: 0 0.6rem; }
	.pick { flex: 1 1 0; min-width: 0; }
	.pick select { width: 100%; min-height: 2.75rem; padding: 0 0.4rem; font-size: 1rem; }
	.basket { display: flex; align-items: center; gap: 0.45rem; min-height: 2.9rem; padding: 0 0.6rem; overflow-x: auto; border-radius: 0.2rem; background: rgba(120, 80, 40, 0.14); flex: none; }
	.basket > :global(svg) { flex: none; }
	.chip { flex: none; min-height: 2.75rem; padding: 0 0.7rem; border: 0; border-radius: 0.2rem; background: var(--slip); box-shadow: 0 1px 3px rgba(50, 26, 10, 0.35); font-size: 0.88rem; font-weight: 600; white-space: nowrap; }
	.empty { font-size: 0.85rem; line-height: 1.2; }
	.act:focus-visible, .chip:focus-visible, .pick select:focus-visible, .pick input:focus-visible { outline: 3px solid var(--ink); outline-offset: -2px; }
</style>
