<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { BOX_SETS, LAMPS, PLANTS, PROPS, WALLS, WOODS, normalizeDecor, type Decor, type PropId } from '#lib/shared/decor';
	import Icon from '#lib/ui/Icon.svelte';

	let { decor, onchange, onclose }: { decor: Decor; onchange: (decor: Decor) => void; onclose: () => void } = $props();

	type Choice = 'wall' | 'wood' | 'boxes' | 'lamp' | 'plant';
	type Tab = Choice | 'props';
	const TABS: { id: Tab; label: string }[] = [
		{ id: 'wall', label: 'Wall' },
		{ id: 'wood', label: 'Wood' },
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
	const entries = <K extends string, V>(o: Record<K, V>) => Object.entries(o) as [K, V][];
	const OPTIONS: Record<Choice, { id: string; label: string; look: string }[]> = {
		wall: entries(WALLS).map(([id, w]) => ({ id, label: w.label, look: wallLook(w) })),
		wood: entries(WOODS).map(([id, w]) => ({ id, label: w.label, look: bands([w.top, w.top, w.shelf], '180deg') })),
		boxes: entries(BOX_SETS).map(([id, b]) => ({ id, label: b.label, look: bands(b.colors.slice(0, 6)) })),
		lamp: entries(LAMPS).map(([id, l]) => ({ id, label: l.label, look: l.shade })),
		plant: entries(PLANTS).map(([id, p]) => ({ id, label: p.label, look: PLANT_LOOK[id] }))
	};

	const opened = untrack(() => $state.snapshot(decor) as Decor);
	let tab = $state<Tab>('wall');
	let busy = $state(false);
	let failed = $state(false);
	/** Lifts the scene while floor things are being picked, so they aren't hidden behind this panel. */
	let lift = $state(false);
	let panel: HTMLElement;
	let height = $state(0);

	function openTab(id: Tab) {
		tab = id;
		lift = false;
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
		onchange(normalizeDecor({ ...decor, [part]: id }));
	}
	function toggle(id: PropId, on: boolean) {
		lift = PROPS[id].place === 'floor';
		onchange(normalizeDecor({ ...decor, props: on ? [...decor.props, id] : decor.props.filter((p) => p !== id) }));
	}

	function cancel() {
		if (busy) return;
		onchange(opened);
		onclose();
	}
	async function done() {
		if (busy) return;
		busy = true;
		failed = false;
		try {
			const res = await fetch('/api/me/decor', {
				method: 'PUT',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(decor),
				signal: AbortSignal.timeout(15_000)
			});
			if (!res.ok) throw new Error();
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
		return () => before?.focus?.({ preventScroll: true });
	});

	$effect(() => {
		const stage = document.querySelector<HTMLElement>('.stage');
		if (!stage) return;
		stage.style.transition = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? '' : 'transform 350ms ease';
		stage.style.transform = lift ? `translateY(${24 - height}px)` : '';
	});
	$effect(() => () => {
		const stage = document.querySelector<HTMLElement>('.stage');
		if (stage) stage.style.transform = '';
	});
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && cancel()} />

<div class="panel" role="dialog" aria-label="Decorate your desk" tabindex="-1" bind:this={panel} bind:offsetHeight={height}>
	<header>
		<button class="x" onclick={cancel} disabled={busy} aria-label="Close without saving"><Icon name="close" /></button>
		<h2>Make it your own</h2>
		<button class="done" onclick={done} disabled={busy}>{busy ? 'Saving…' : 'Done'}</button>
	</header>
	{#if failed}<p class="error" role="alert">Couldn't save your desk. Try again in a moment.</p>{/if}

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
			<div class="grid extras">
				{#each entries(PROPS) as [id, p] (id)}
					<label class="extra">
						<input type="checkbox" checked={decor.props.includes(id)} disabled={busy} onchange={(e) => toggle(id, e.currentTarget.checked)} />
						<span>{p.label}</span>
					</label>
				{/each}
			</div>
		{:else}
			{@const part = tab}
			<div class="grid" role="radiogroup" aria-labelledby="decor-tab-{part}" style:--cols={OPTIONS[part].length > 4 ? 3 : 4}>
				{#each OPTIONS[part] as o (part + o.id)}
					<label class="option">
						<input type="radio" name="decor-{part}" value={o.id} checked={decor[part] === o.id} disabled={busy} onchange={() => choose(part, o.id)} />
						<span class="swatch" class:empty={!o.look} style:background={o.look || null}></span>
						<span class="name">{o.label}</span>
					</label>
				{/each}
			</div>
		{/if}
	</div>
</div>

<style>
	.panel { position: fixed; left: 0; right: 0; bottom: 0; z-index: 55; box-sizing: border-box; max-width: 32rem; max-height: 45vh; max-height: 45dvh; margin: 0 auto; padding: 0.5rem 0.75rem max(0.75rem, env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 0.5rem; background: #fbf4e4; color: #3a2a20; border-radius: 1.25rem 1.25rem 0 0; box-shadow: 0 -6px 24px rgba(80, 40, 20, 0.25); }
	.panel:focus { outline: none; }
	header { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; }
	h2 { margin: 0; font-size: 1rem; white-space: nowrap; }
	button { font: inherit; color: inherit; border: 0; background: none; min-height: 2.75rem; cursor: pointer; }
	button:disabled { opacity: 0.6; }
	.x { width: 3rem; display: grid; place-items: center start; padding-left: 0.4rem; }
	.done { min-width: 4.5rem; min-height: 2.5rem; padding: 0 1rem; border-radius: 999px; background: #b94f30; color: #fff; font-weight: 700; }
	.error { margin: 0; padding: 0.5rem 0.75rem; border-radius: 0.6rem; background: #f6d9cb; font-size: 0.9rem; }
	.tabs { display: flex; overflow-x: auto; flex: none; border-bottom: 1px solid rgba(58, 42, 32, 0.15); }
	.tabs button { flex: 1 0 auto; padding: 0 0.4rem; font-size: 0.9rem; border-bottom: 3px solid transparent; }
	.tabs [aria-selected='true'] { font-weight: 700; border-bottom-color: #b94f30; }
	.options { overflow-y: auto; min-height: 5.5rem; }
	.grid { display: grid; grid-template-columns: repeat(var(--cols), 1fr); gap: 0.25rem; padding: 0.25rem 0; }
	.option { position: relative; display: grid; justify-items: center; align-content: start; gap: 0.3rem; padding: 0.3rem 0.1rem; min-height: 2.75rem; border-radius: 0.75rem; cursor: pointer; text-align: center; }
	.option input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
	.swatch { width: 2.6rem; height: 2.6rem; box-sizing: border-box; border-radius: 50%; border: 1px solid rgba(58, 42, 32, 0.3); }
	.swatch.empty { border: 2px dashed rgba(58, 42, 32, 0.45); }
	.name { font-size: 0.8rem; line-height: 1.15; }
	.option input:checked ~ .swatch { box-shadow: 0 0 0 3px #fbf4e4, 0 0 0 6px #b94f30; }
	.option input:checked ~ .name { font-weight: 700; }
	.grid.extras { grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr)); gap: 0.4rem; }
	.extra { display: flex; align-items: center; gap: 0.6rem; min-height: 2.75rem; padding: 0 0.7rem; border-radius: 0.75rem; background: rgba(58, 42, 32, 0.07); font-size: 0.9rem; cursor: pointer; }
	.extra:has(input:checked) { background: #f3dcc6; }
	.extra input { width: 1.2rem; height: 1.2rem; margin: 0; accent-color: #b94f30; }
	button:focus-visible, .option:has(input:focus-visible), .extra:has(input:focus-visible) { outline: 3px solid #3a2a20; outline-offset: -2px; }
</style>
