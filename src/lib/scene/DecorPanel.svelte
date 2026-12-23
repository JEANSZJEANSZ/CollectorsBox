<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { BACKDROPS, BOX_SETS, COATS, LAMPS, PLANTS, PROPS, WALLS, WEATHERS, WOODS, normalizeDecor, type Decor, type PropId } from '#lib/shared/decor';
	import type { Arranger } from '#lib/arrange/Arranger.svelte.ts';
	import ArrangeTools from '#lib/arrange/ArrangeTools.svelte';
	import type { ScanFiles } from '#lib/scan/ScanFiles';
	import { freeSlot } from '#lib/shared/scans';
	import { makeRoom, PIECES, PIECE_IDS, places } from '#lib/shared/pieces';
	import type { PaintSession } from '#lib/paint/PaintSession.svelte.ts';
	import PaintTools from '#lib/paint/PaintTools.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import PieceThumb from './PieceThumb.svelte';
	import { WEATHER_LOOK } from './weather/looks';

	let {
		decor,
		paint,
		arrange,
		scans,
		height = $bindable(0),
		onchange,
		onclose
	}: { decor: Decor; paint: PaintSession; arrange: Arranger; scans: ScanFiles; /** How much of the screen this covers, in pixels. */ height?: number; onchange: (decor: Decor) => void; onclose: () => void } = $props();

	type Choice = 'wall' | 'wood' | 'backdrop' | 'boxes' | 'lamp' | 'plant' | 'weather';
	type Tab = Choice | 'props';
	const TABS: { id: Tab; label: string }[] = [
		{ id: 'wall', label: 'Wall' },
		{ id: 'wood', label: 'Wood' },
		{ id: 'backdrop', label: 'Backdrop' },
		{ id: 'weather', label: 'Weather' },
		{ id: 'boxes', label: 'Boxes' },
		{ id: 'lamp', label: 'Lamp' },
		{ id: 'plant', label: 'Plant' },
		{ id: 'props', label: 'Extras' }
	];

	/** Hard-edged colour bands for a swatch. */
	const bands = (colors: readonly string[], angle = '90deg') =>
		`linear-gradient(${angle}, ${colors.map((c, i) => `${c} ${(i / colors.length) * 100}% ${((i + 1) / colors.length) * 100}%`).join(', ')})`;

	const sprigs = (color: string, ink: string) => {
		const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='20' height='20'><g fill='${ink}' stroke='${ink}'><path d='M10 17V5' fill='none'/><ellipse cx='7' cy='11' rx='1.6' ry='3' transform='rotate(-45 7 11)'/><ellipse cx='13' cy='9' rx='1.6' ry='3' transform='rotate(45 13 9)'/><ellipse cx='10' cy='4' rx='1.6' ry='3'/></g></svg>`;
		return `url("data:image/svg+xml,${encodeURIComponent(svg)}") center / 20px, ${color}`;
	};
	function wallLook({ color, pattern, ink = color }: (typeof WALLS)[Decor['wall']]) {
		if (pattern === 'stripes') return `repeating-linear-gradient(90deg, ${color} 0 6px, ${ink} 6px 12px)`;
		if (pattern === 'sprigs') return sprigs(color, ink);
		if (pattern === 'dots') return `radial-gradient(circle at 25% 25%, ${ink} 2.5px, transparent 3px) 0 0 / 14px 14px, radial-gradient(circle at 75% 75%, ${ink} 2.5px, transparent 3px) 0 0 / 14px 14px, ${color}`;
		return color;
	}

	const PLANT_LOOK: Record<Decor['plant'], string> = {
		leafy: bands(['#6f9a5a', '#6f9a5a', '#c8704d'], '180deg'),
		cactus: bands(['#5f8a66', '#5f8a66', '#e6d3ae'], '180deg'),
		tulips: bands(['#e07a68', '#7fa866', '#8fa9b5'], '180deg'),
		none: ''
	};
	const COAT_LOOK: Record<Decor['coat'], string> = {
		ginger: bands(['#e9ad69', '#c47c3c', '#e9ad69', '#c47c3c', '#e9ad69'], '100deg'),
		grey: bands(['#b3b0ae', '#77747a', '#b3b0ae', '#77747a', '#b3b0ae'], '100deg'),
		black: '#46403f',
		white: '#f8f0e4',
		calico: 'radial-gradient(circle at 22% 24%, #4d4242 26%, transparent 27%), radial-gradient(circle at 80% 72%, #e0954f 34%, transparent 35%), #fbf1e2'
	};
	const PLACES = [
		{ place: 'floor', label: 'On the floor' },
		{ place: 'desk', label: 'On the desk and windowsill' },
		{ place: 'wall', label: 'On the walls' }
	] as const;
	/** The picture for an extra: its piece, or one of its pieces. */
	const pictureOf = (id: PropId) => PIECE_IDS.find((p) => PIECES[p].prop === id) ?? id;
	/** The cat sleeps on its chair, so without the chair it is away too. */
	const catIsHome = $derived(decor.props.includes('cat') && !!places(decor).chair);
	const entries = <K extends string, V>(o: Record<K, V>) => Object.entries(o) as [K, V][];
	const OPTIONS: Record<Choice, { id: string; label: string; look: string }[]> = {
		wall: entries(WALLS).map(([id, w]) => ({ id, label: w.label, look: wallLook(w) })),
		wood: entries(WOODS).map(([id, w]) => ({ id, label: w.label, look: w.color })),
		backdrop: entries(BACKDROPS).map(([id, b]) => ({ id, label: b.label, look: bands([b.day, b.night]) })),
		boxes: entries(BOX_SETS).map(([id, b]) => ({ id, label: b.label, look: bands(b.colors.slice(0, 6)) })),
		lamp: entries(LAMPS).map(([id, l]) => ({ id, label: l.label, look: l.shade })),
		plant: entries(PLANTS).map(([id, p]) => ({ id, label: p.label, look: PLANT_LOOK[id] })),
		weather: entries(WEATHERS).map(([id, w]) => ({ id, label: w.label, look: WEATHER_LOOK[id] }))
	};

	const opened = untrack(() => $state.snapshot(decor) as Decor);
	let tab = $state<Tab>('wall');
	let busy = $state(false);
	let failed = $state(false);
	let panel: HTMLElement;
	/** Asking whether new paint may be thrown away. */
	let asking = $state(false);
	/** A ready-made wall was picked, which paint may be hiding. */
	let pickedWall = $state(false);
	const covered = $derived(pickedWall && (paint.walls.back.hasPaint || paint.walls.side.hasPaint));

	/** Starts or stops painting. The button that did it is gone afterwards, so the panel takes the focus. */
	function face(wall: 'back' | null) {
		paint.facing = wall;
		panel.focus({ preventScroll: true });
	}
	function startFresh() {
		paint.walls.back.clear();
		paint.walls.side.clear();
	}

	function move(on: boolean) {
		if (on) arrange.start();
		else arrange.stop();
		panel.focus({ preventScroll: true });
	}
	const rearranged = $derived(JSON.stringify([decor.layout, decor.scans]) !== JSON.stringify([opened.layout, opened.scans]));

	/** Bringing in something real, on a screen of its own. */
	let scanning = $state(false);
	const slot = $derived(freeSlot(decor.scans));
	function scanned({ glb, ...scan }: { glb: Uint8Array<ArrayBuffer>; name: string; height: number; half: number }) {
		scanning = false;
		// It comes in picked up, ready to be placed.
		if (!arrange.on) move(true);
		arrange.add({ id: scans.keep(glb), ...scan });
	}

	function openTab(id: Tab) {
		tab = id;
	}
	function ontabkey(e: KeyboardEvent) {
		const i = TABS.findIndex((t) => t.id === tab);
		const n = TABS.length;
		const to = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
		if (to === undefined) return;
		e.preventDefault();
		openTab(TABS[to].id);
		document.getElementById(`decor-tab-${TABS[to].id}`)?.focus();
	}

	function choose(part: Choice, id: string) {
		if (part === 'wall') pickedWall = true;
		const next = normalizeDecor({ ...decor, [part]: id });
		// Something may have been moved to where the desk plant stands. Picking one also takes it out of the basket.
		if (part === 'plant' && next.layout.plant === null) delete next.layout.plant;
		onchange(part === 'plant' && decor.plant === 'none' ? makeRoom(next, ['plant']) : next);
	}
	function toggle(id: PropId, on: boolean) {
		const next = normalizeDecor({ ...decor, props: on ? [...decor.props, id] : decor.props.filter((p) => p !== id) });
		// It may come back to a spot that something else has taken.
		onchange(on ? makeRoom(next, PIECE_IDS.filter((p) => PIECES[p].prop === id)) : next);
	}

	function cancel() {
		if (busy) return;
		if ((paint.dirty || rearranged) && !asking) {
			asking = true;
			return;
		}
		void paint.discard();
		onchange(opened);
		onclose();
	}
	async function done() {
		if (busy) return;
		busy = true;
		failed = false;
		asking = false;
		try {
			// Files first: the decor may only name paint and scans the server already has.
			const chosen = normalizeDecor({ ...decor, paint: await paint.save(), scans: await scans.save(decor.scans) });
			const res = await fetch('/api/me/decor', {
				method: 'PUT',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(chosen),
				signal: AbortSignal.timeout(15_000)
			});
			if (!res.ok) throw new Error();
			paint.saved(chosen.paint);
			onchange(chosen);
			onclose();
		} catch {
			failed = true;
		} finally {
			busy = false;
		}
	}

	onMount(() => {
		const before = document.activeElement as HTMLElement | null;
		panel.focus({ preventScroll: true });
		return () => {
			paint.facing = null;
			arrange.stop();
			before?.focus?.({ preventScroll: true });
		};
	});
</script>

<svelte:window onkeydown={(e) => {
		if (e.key !== 'Escape') return;
		if (asking) asking = false;
		else cancel();
	}}
/>
<!-- Nothing more can be painted while saving or being asked about it. -->
{#if (busy || asking) && (paint.facing || arrange.on)}<div class="hold"></div>{/if}

<div class="panel hem" role="dialog" aria-label="Decorate your desk" tabindex="-1" bind:this={panel} bind:offsetHeight={height}>
	<header>
		<button class="x" onclick={cancel} disabled={busy} aria-label="Close without saving"><Icon name="close" /></button>
		<h2>Make it your own</h2>
		<button class="btn done" onclick={done} disabled={busy}>{busy ? 'Saving…' : 'Done'}</button>
	</header>
	{#if failed}<p class="error" role="alert">Couldn't save your desk. Try again in a moment.</p>{/if}

	{#if asking}
		<div class="ask" role="alertdialog" aria-labelledby="ask-paint">
			<p id="ask-paint">{paint.dirty ? (rearranged ? 'Throw away your new paint and arrangement?' : 'Throw away your new paint?') : 'Throw away your new arrangement?'}</p>
			<!-- svelte-ignore a11y_autofocus -->
			<button class="btn" autofocus onclick={() => (asking = false)}>{paint.dirty ? 'Keep painting' : 'Keep arranging'}</button>
			<button class="btn plain" onclick={cancel}>Throw away</button>
		</div>
	{:else if paint.facing}
		<PaintTools {paint} onback={() => face(null)} />
	{:else if arrange.on}
		<ArrangeTools {arrange} {decor} onscan={slot && (() => (scanning = true))} onback={() => move(false)} />
	{:else}
		<button class="btn move" onclick={() => move(true)} disabled={busy}><Icon name="chair" />Arrange the room</button>
		<div class="tabs" role="tablist" aria-label="What to change">
			{#each TABS as t (t.id)}
				<button
					role="tab"
					id="decor-tab-{t.id}"
					aria-selected={tab === t.id}
					aria-controls="decor-options"
					tabindex={tab === t.id ? 0 : -1}
					onclick={() => openTab(t.id)}
					onkeydown={ontabkey}>{t.label}</button
				>
			{/each}
		</div>

		<div class="options" id="decor-options" role="tabpanel" aria-labelledby="decor-tab-{tab}">
			{#if tab === 'props'}
				<button class="btn roll" onclick={() => (scanning = true)} disabled={busy || !slot}><Icon name="scan" />Add something real</button>
				{#if catIsHome}
					<h3 id="cat-coat">The cat's coat</h3>
					<div class="grid" role="radiogroup" aria-labelledby="cat-coat" style:--cols={5}>
						{#each entries(COATS) as [id, c] (id)}
							<label class="option">
								<input type="radio" name="decor-coat" value={id} checked={decor.coat === id} disabled={busy} onchange={() => onchange({ ...decor, coat: id })} />
								<span class="cut"><span class="swatch" style:background={COAT_LOOK[id]}></span></span>
								<span class="name">{c.label}</span>
							</label>
						{/each}
					</div>
				{/if}
				{#each PLACES as { place, label } (place)}
					<h3 id="extras-{place}">{label}</h3>
					<div class="grid extras" role="group" aria-labelledby="extras-{place}">
						{#each entries(PROPS).filter(([, p]) => p.place === place) as [id, p] (id)}
							<label class="extra">
								<PieceThumb id={pictureOf(id)} />
								<span>{p.label}</span>
								<input type="checkbox" checked={decor.props.includes(id)} disabled={busy} onchange={(e) => toggle(id, e.currentTarget.checked)} />
							</label>
						{/each}
					</div>
				{/each}
			{:else}
				{@const part = tab}
				{#if part === 'wall'}
					<button class="btn roll" onclick={() => face('back')} disabled={busy}><Icon name="roller" />Paint</button>
					{#if covered}
						<p class="covered" role="status">Your paint is on top of this. <button class="btn plain" onclick={startFresh} disabled={busy}>Start fresh</button></p>
					{/if}
				{/if}
				<div class="grid" role="radiogroup" aria-labelledby="decor-tab-{part}" style:--cols={{ 6: 3, 9: 5 }[OPTIONS[part].length] ?? 4}>
					{#each OPTIONS[part] as o (part + o.id)}
						<label class="option">
							<input type="radio" name="decor-{part}" value={o.id} checked={decor[part] === o.id} disabled={busy} onchange={() => choose(part, o.id)} />
							<span class="cut"><span class="swatch" class:empty={!o.look} style:background={o.look || null}></span></span>
							<span class="name">{o.label}</span>
						</label>
					{/each}
				</div>
				{#if part === 'weather' && decor.weather === 'fireflies'}<p class="note" role="status">They come out at dusk.</p>{/if}
			{/if}
		</div>
	{/if}
</div>
{#if scanning}
	{#await import('#lib/scan/ScanStudio.svelte') then { default: ScanStudio }}
		<ScanStudio onadd={scanned} onclose={() => (scanning = false)} />
	{:catch}
		<p class="slip toast" role="alert">That couldn't open. Check your connection. <button class="btn" onclick={() => (scanning = false)}>Close</button></p>
	{/await}
{/if}

<style>
	.hold { position: fixed; inset: 0; z-index: 54; }
	.panel { position: fixed; left: 0; right: 0; bottom: 0; z-index: 55; box-sizing: border-box; max-width: 32rem; max-height: 45vh; max-height: 45dvh; margin: 0 auto; padding: 0.8rem 1rem max(1rem, env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 0.5rem; }
	header { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; }
	h2 { margin: 0; font-size: 1.08rem; white-space: nowrap; }
	.x, .tabs button { border: 0; background: none; min-height: 2.75rem; }
	button:disabled { opacity: 0.6; }
	.x { width: 3rem; display: grid; place-items: center start; padding-left: 0.4rem; }
	.done { min-width: 4.5rem; transform: rotate(1.2deg); }
	.error { margin: 0; padding: 0.5rem 0.75rem; border-radius: 0.2rem; background: #f6d9cb; font-size: 0.9rem; }
	.ask { display: flex; flex-wrap: wrap; gap: 0.6rem; justify-content: center; padding: 0.4rem 0 0.6rem; }
	.ask p { margin: 0; flex: 1 0 100%; text-align: center; font: 600 1.05rem var(--hand); }
	.move { flex: none; }
	.roll { width: 100%; margin-top: 0.4rem; }
	.covered { margin: 0.4rem 0 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; padding: 0.3rem 0.6rem; border-radius: 0.2rem; background: var(--slip); font-size: 0.9rem; }
	.note { margin: 0.1rem 0 0.3rem; text-align: center; font: 600 0.9rem var(--hand); }
	.tabs { display: flex; overflow-x: auto; flex: none; border-bottom: 1.5px dashed rgba(163, 85, 47, 0.45); }
	.tabs button { flex: 1 0 auto; padding: 0 0.3rem; font-size: 0.88rem; border-bottom: 3px solid transparent; }
	.tabs [aria-selected='true'] { font-weight: 700; border-bottom-color: var(--thread); }
	.options { overflow-y: auto; min-height: 5.5rem; }
	.grid { display: grid; grid-template-columns: repeat(var(--cols), 1fr); gap: 0.25rem; padding: 0.25rem 0; }
	.option { position: relative; display: grid; justify-items: center; align-content: start; gap: 0.3rem; padding: 0.3rem 0.1rem; min-height: 2.75rem; border-radius: 0.2rem; cursor: pointer; text-align: center; }
	.option input { position: absolute; z-index: 1; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
	/* Fabric samples with pinked edges; the shadow is on the wrapper because clipping would cut it off. */
	.cut { filter: drop-shadow(0 0 0.7px rgba(50, 26, 10, 0.7)) drop-shadow(0 2px 2px rgba(50, 26, 10, 0.3)); }
	.swatch { display: block; width: 2.7rem; height: 2.7rem; box-sizing: border-box; clip-path: polygon(0% 5%, 5% 0%, 10% 5%, 15% 0%, 20% 5%, 25% 0%, 30% 5%, 35% 0%, 40% 5%, 45% 0%, 50% 5%, 55% 0%, 60% 5%, 65% 0%, 70% 5%, 75% 0%, 80% 5%, 85% 0%, 90% 5%, 95% 0%, 100% 5%, 95% 5%, 100% 10%, 95% 15%, 100% 20%, 95% 25%, 100% 30%, 95% 35%, 100% 40%, 95% 45%, 100% 50%, 95% 55%, 100% 60%, 95% 65%, 100% 70%, 95% 75%, 100% 80%, 95% 85%, 100% 90%, 95% 95%, 100% 100%, 95% 95%, 90% 100%, 85% 95%, 80% 100%, 75% 95%, 70% 100%, 65% 95%, 60% 100%, 55% 95%, 50% 100%, 45% 95%, 40% 100%, 35% 95%, 30% 100%, 25% 95%, 20% 100%, 15% 95%, 10% 100%, 5% 95%, 0% 100%, 5% 95%, 0% 90%, 5% 85%, 0% 80%, 5% 75%, 0% 70%, 5% 65%, 0% 60%, 5% 55%, 0% 50%, 5% 45%, 0% 40%, 5% 35%, 0% 30%, 5% 25%, 0% 20%, 5% 15%, 0% 10%, 5% 5%); }
	.swatch.empty { clip-path: none; border: 2px dashed rgba(63, 40, 22, 0.5); border-radius: 0.2rem; }
	.name { font-size: 0.8rem; line-height: 1.15; }
	.option:has(input:checked) { background: var(--slip); box-shadow: 0 1px 3px rgba(50, 26, 10, 0.35); }
	.option:has(input:checked) .cut { transform: rotate(-4deg) scale(1.06); }
	.option input:checked ~ .name { font-weight: 700; }
	h3 { margin: 0.6rem 0 0.15rem; font-size: 0.9rem; }
	.grid.extras { grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr)); gap: 0.4rem; }
	.extra { --thumb: 2.5rem; display: flex; align-items: center; gap: 0.5rem; min-height: 2.9rem; padding: 0 0.6rem 0 0.35rem; line-height: 1.15; border-radius: 0.2rem; background: rgba(244, 234, 210, 0.45); font-size: 0.9rem; cursor: pointer; }
	.extra:has(input:checked) { background: var(--slip); box-shadow: 0 1px 3px rgba(50, 26, 10, 0.35); }
	.extra input { flex: none; width: 1.2rem; height: 1.2rem; margin: 0 0 0 auto; }
	.x:focus-visible, .tabs button:focus-visible, .option:has(input:focus-visible), .extra:has(input:focus-visible) { outline: 3px solid var(--ink); outline-offset: -2px; }
</style>
