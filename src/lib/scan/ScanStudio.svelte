<script lang="ts">
	import '../capture/ui/capture.css';
	import { Canvas } from '@threlte/core';
	import { onDestroy, onMount, untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { NoToneMapping, Quaternion } from 'three';
	import { cleanName, MAX_NAME, SCAN_HALF, SCAN_HEIGHT } from '#lib/shared/scans';
	import Icon from '#lib/ui/Icon.svelte';
	import { makeScan, type Made } from './make';
	import { toModel, type Model } from './model';
	import { openScan, ScanProblem } from './open';
	import { finished, Preview } from './preview';
	import { NothingLeft, type Step } from './shrink';
	import { combine, middleAbove, tip, turned, type Quat, type Soup } from './soup';
	import Turntable from './Turntable.svelte';

	// Bringing in something real: open the file, stand it up, cut the table away, give it a name and a size.
	let { onadd, onclose }: { onadd: (scan: { glb: Uint8Array<ArrayBuffer>; name: string; height: number; half: number }) => void; onclose: () => void } = $props();

	type Stage = 'file' | 'stand' | 'trim' | 'size';
	let stage = $state<Stage>('file');
	let error = $state<string | null>(null);
	/** What is being worked on, to show while waiting. */
	let busy = $state<{ words: string; done: number | null } | null>(null);
	let work: AbortController | null = null;

	let soup: Soup | null = null;
	let preview = $state.raw<Preview | null>(null);
	/** A few thousand of its points: enough to measure with, few enough to measure while a slider moves. */
	let sample = new Float32Array();

	/** Goes up when an opening is given up, which can't be stopped halfway: what it brings is ignored. */
	let opening = 0;
	async function open(e: Event & { currentTarget: HTMLInputElement }) {
		const input = e.currentTarget;
		const file = input.files?.[0];
		input.value = ''; // the same file may be tried again
		if (!file || busy) return;
		error = null;
		const mine = ++opening;
		busy = { words: 'Opening your scan…', done: null };
		await painted();
		try {
			const next = await openScan(file);
			if (gone || mine !== opening) return;
			start(next, file.name);
		} catch (e) {
			if (mine === opening) error = e instanceof ScanProblem ? e.message : "That didn't work. Try again, or export the scan once more.";
		} finally {
			if (mine === opening) busy = null;
		}
	}
	/** Lets the page show what it is about to do, before the work holds it up for a moment. */
	const painted = () => new Promise((done) => setTimeout(done, 50));

	function start(next: Soup, file: string) {
		preview?.dispose();
		soup = next;
		preview = new Preview(next);
		const points = next.position.length / 3;
		const step = Math.max(1, Math.floor(points / 20_000));
		sample = new Float32Array(Math.ceil(points / step) * 3);
		for (let i = 0, n = 0; i < points; i += step, n++) for (let k = 0; k < 3; k++) sample[n * 3 + k] = next.position[i * 3 + k];
		base = [0, 0, 0, 1];
		lean = { x: 0, z: 0 };
		untrim();
		made = null;
		name = cleanName(file.replace(/\.glb$/i, '').replace(/[_-]+/g, ' '));
		stage = 'stand';
		yaw = 0.35;
		turning = true;
	}

	// ---- looking round it ----
	let yaw = $state(0.35);
	let pitch = $state(0.32);
	/** Turns by itself until it is touched. */
	let turning = $state(true);
	$effect(() => {
		if (!turning || stage === 'file' || prefersReducedMotion.current) return;
		// While it is being stood up it only sways, or "forward" would be another way every second.
		const sways = stage === 'stand';
		const from = untrack(() => (sways ? quarter * (Math.PI / 2) : yaw));
		let last = performance.now();
		let time = 0;
		let frame = requestAnimationFrame(function go(now) {
			time += Math.min(0.1, (now - last) / 1000);
			last = now;
			yaw = sways ? from + 0.35 + Math.sin(time * 0.8) * 0.3 : from + time * 0.5;
			frame = requestAnimationFrame(go);
		});
		return () => cancelAnimationFrame(frame);
	});
	let grip: { id: number; x: number; y: number } | null = null;
	function ondown(e: PointerEvent & { currentTarget: HTMLElement }) {
		if (grip) return;
		grip = { id: e.pointerId, x: e.clientX, y: e.clientY };
		turning = false;
		try {
			e.currentTarget.setPointerCapture(e.pointerId);
		} catch {
			// Already lifted; dragging still works without capture.
		}
	}
	function onmove(e: PointerEvent) {
		if (e.pointerId !== grip?.id) return;
		look(-(e.clientX - grip.x) * 0.011, (e.clientY - grip.y) * 0.008);
		grip = { id: e.pointerId, x: e.clientX, y: e.clientY };
	}
	const onup = (e: PointerEvent) => void (e.pointerId === grip?.id && (grip = null));
	function look(across: number, up: number) {
		turning = false;
		yaw += across;
		pitch = Math.min(1.45, Math.max(-0.1, pitch + up));
	}
	function onlookkey(e: KeyboardEvent) {
		const step = { ArrowLeft: [0.2, 0], ArrowRight: [-0.2, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[e.key];
		if (!step) return;
		e.preventDefault();
		look(step[0], step[1]);
	}
	/** Which side is nearest, as a quarter 0 to 3. Tipping goes towards the viewer, wherever that is. */
	const quarter = $derived(((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4);
	/** From across and towards the viewer to x and z. */
	const fromView = (across: number, near: number) => {
		const [c, s] = [[1, 0, -1, 0][quarter], [0, 1, 0, -1][quarter]];
		return { x: across * c + near * s, z: near * c - across * s };
	};

	// ---- standing it up ----
	const RAD = Math.PI / 180;
	let base = $state.raw<Quat>([0, 0, 0, 1]);
	/** Fine tilt on top of that: the level axis it leans round, as long as the angle in degrees. */
	let lean = $state.raw({ x: 0, z: 0 });
	const turn = $derived(combine(base, tip(lean.x * RAD, lean.z * RAD)));
	function quarterTurn(way: 'forward' | 'side') {
		turning = false;
		const axis = way === 'forward' ? fromView(1, 0) : fromView(0, -1);
		base = combine(turn, tip((axis.x * Math.PI) / 2, (axis.z * Math.PI) / 2));
		lean = { x: 0, z: 0 };
		untrim();
	}
	/** The tilt as the viewer sees it. */
	const seen = $derived.by(() => {
		const [across, near] = [fromView(1, 0), fromView(0, -1)];
		return { forward: lean.x * across.x + lean.z * across.z, side: lean.x * near.x + lean.z * near.z };
	});
	function tilt(forward: number, side: number) {
		turning = false;
		const [across, near] = [fromView(1, 0), fromView(0, -1)];
		lean = { x: across.x * forward + near.x * side, z: across.z * forward + near.z * side };
		untrim();
	}

	// ---- cutting the table away ----
	/** Share of the height that sinks into the plate, and of the width that stays on it. */
	let sink = $state(0);
	let keep = $state(1);
	/** Slid by hand from where it was put, as a share of the width. */
	let slid = $state.raw({ x: 0, z: 0 });
	function untrim() {
		sink = 0;
		keep = 1;
		slid = { x: 0, z: 0 };
	}
	const points = $derived(preview ? turned(sample, turn) : sample);
	const high = $derived.by(() => {
		let [low, top] = [Infinity, -Infinity];
		for (let i = 1; i < points.length; i += 3) {
			low = Math.min(low, points[i]);
			top = Math.max(top, points[i]);
		}
		return { low, top };
	});
	const floor = $derived(high.low + (high.top - high.low) * sink);
	/** The middle of what is left, and how far it reaches. A few crumbs far away don't count. */
	const spread = $derived.by(() => {
		const from = middleAbove(points, floor) ?? { x: 0, z: 0 };
		const far: number[] = [];
		for (let i = 0; i < points.length; i += 3) if (points[i + 1] >= floor) far.push(Math.hypot(points[i] - from.x, points[i + 2] - from.z));
		far.sort((a, b) => a - b);
		return { ...from, far: (far[Math.floor((far.length - 1) * 0.995)] ?? 1) * 1.04 || 1 };
	});
	const center = $derived({ x: spread.x + slid.x * spread.far, z: spread.z + slid.z * spread.far });
	const plate = $derived(spread.far * keep);
	const ring = $derived(keep < 1 ? { ...center, r: plate } : null);
	function slide(across: number, near: number) {
		turning = false;
		const by = fromView(across, near);
		// Sliding the thing one way is moving the plate the other way.
		slid = { x: slid.x - by.x * 0.04, z: slid.z - by.z * 0.04 };
	}

	$effect(() => {
		if (!preview) return;
		preview.turn.makeRotationFromQuaternion(new Quaternion(...turn));
		preview.cut = sink > 0 ? floor : -Infinity;
		preview.ring.set(center.x, center.z, ring?.r ?? 1e9);
		preview.ghost = stage === 'trim';
	});

	// ---- making it small, and its size ----
	let made = $state.raw<(Made & { model: Model; object: ReturnType<typeof finished> }) | null>(null);
	let name = $state('');
	let height = $state(20);
	const WORDS: Record<Step, [string, number, number]> = { cutting: ['Cutting it out…', 0, 0.15], smoothing: ['Smoothing it…', 0.15, 0.3], painting: ['Painting it…', 0.3, 0.95] };
	const tallest = $derived(made ? Math.max(SCAN_HEIGHT.min, Math.min(SCAN_HEIGHT.max, Math.floor(SCAN_HALF.max / made.half))) : SCAN_HEIGHT.max);
	const cm = $derived(Math.min(tallest, Math.max(SCAN_HEIGHT.min, Number(height) || SCAN_HEIGHT.min)));

	async function make() {
		if (!soup) return;
		error = null;
		turning = false;
		forget();
		busy = { words: WORDS.cutting[0], done: 0 };
		work = new AbortController();
		try {
			const { signal } = work;
			const result = await makeScan(
				soup,
				{ turn, cut: sink > 0 ? floor : -Infinity, ring },
				(step, part) => {
					const [words, from, to] = WORDS[step];
					busy = { words, done: from + (to - from) * part };
				},
				signal
			);
			const model = await toModel(result.glb);
			if (signal.aborted) return model.dispose();
			made = { ...result, model, object: finished(model) };
			height = Math.min(height, tallest);
			stage = 'size';
			turning = true;
		} catch (e) {
			if (work?.signal.aborted) return;
			console.error('The scan could not be made smaller', e);
			error = e instanceof NothingLeft ? 'Nothing is left on the plate. Raise it out again, or make the plate bigger.' : "That didn't work on this device. Try exporting the scan at a lower quality.";
		} finally {
			busy = null;
			work = null;
		}
	}
	function forget() {
		made?.object.material.dispose();
		made?.model.dispose();
		made = null;
	}

	function add(e: SubmitEvent) {
		e.preventDefault();
		const clean = cleanName(name);
		if (!made || !clean) return;
		onadd({ glb: made.glb, name: clean, height: Math.round(cm * 10) / 10, half: Math.round(Math.max(SCAN_HALF.min, made.half * cm) * 10) / 10 });
	}

	function back() {
		error = null;
		if (busy) {
			work?.abort();
			opening++;
			busy = null;
		} else if (stage === 'size') stage = 'trim';
		else if (stage === 'trim') stage = 'stand';
		else if (stage === 'stand') stage = 'file';
		else onclose();
	}

	let gone = false;
	let dialog: HTMLDialogElement;
	onMount(() => dialog.showModal());
	onDestroy(() => {
		gone = true;
		work?.abort();
		forget();
		preview?.dispose();
	});
	function onkeydown(e: KeyboardEvent) {
		// The panel and the room behind listen for keys as well.
		e.stopPropagation();
		if (e.key !== 'Escape') return;
		e.preventDefault();
		back();
	}
	// The button just pressed may be gone with its step. Without focus in here, keys would go nowhere.
	$effect(() => {
		void [stage, busy];
		if (!dialog.contains(document.activeElement)) dialog.focus();
	});
	const HINTS: Record<Exclude<Stage, 'file'>, string> = {
		stand: 'Stand it up the way it sits on a shelf.',
		trim: 'Sink the table into the plate. Whatever is not on the plate goes away.',
		size: 'How tall is the real one? The mug is an ordinary mug.'
	};
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog class="cap" aria-label="Add something real" tabindex="-1" bind:this={dialog} {onkeydown} oncancel={(e) => (e.preventDefault(), back())} {onclose}>
	{#if stage === 'file' || !preview}
		<div class="intro">
			<div class="card hem whole">
				<!-- A bear being walked round with a phone -->
				<svg viewBox="0 0 200 120" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
					<ellipse cx="100" cy="88" rx="84" ry="24" stroke="var(--thread)" stroke-dasharray="7 6" />
					<path d="M176 76l8 3-3 8" stroke="var(--thread)" />
					<g fill="var(--slip)">
						<circle cx="84" cy="24" r="8" /><circle cx="116" cy="24" r="8" />
						<ellipse cx="78" cy="68" rx="8" ry="13" transform="rotate(24 78 68)" /><ellipse cx="122" cy="68" rx="8" ry="13" transform="rotate(-24 122 68)" />
						<ellipse cx="100" cy="72" rx="22" ry="22" />
						<ellipse cx="85" cy="92" rx="11" ry="7" /><ellipse cx="115" cy="92" rx="11" ry="7" />
						<circle cx="100" cy="38" r="20" />
						<rect x="24" y="78" width="19" height="32" rx="3.5" transform="rotate(-9 33 94)" />
					</g>
					<path d="M93 35v.2M107 35v.2M97 43q3 3 6 0M31 84l5-.8" />
				</svg>
				<h2>Bring in something real</h2>
				<ol>
					<li>Scan a plushie or another thing you love with a phone app, such as Scaniverse or KIRI Engine.</li>
					<li>Walk slowly all the way round it, in soft light.</li>
					<li>Export it as GLB, and open that file here.</li>
				</ol>
				<label class="btn pick" class:off={busy}>
					<Icon name="file" />{busy ? busy.words : 'Open a GLB file'}
					<input type="file" accept=".glb,model/gltf-binary" onchange={open} aria-disabled={!!busy} />
				</label>
				{#if preview && !busy}<button class="btn plain" onclick={() => (stage = 'stand')}>Go on with the last one</button>{/if}
			</div>
		</div>
		<div class="cap-bar"><button class="cap-btn quiet" onclick={onclose}><Icon name="arrow-left" size={18} />Not now</button></div>
	{:else}
		<p class="cap-hint">{HINTS[stage]}</p>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="view" role="application" aria-label="Your scan. Drag it, or use the arrow keys, to look round it." tabindex="0" onpointerdown={ondown} onpointermove={onmove} onpointerup={onup} onpointercancel={onup} onkeydown={onlookkey}>
			<Canvas dpr={[1, 2]} toneMapping={NoToneMapping}>
				{#if stage === 'size' && made}
					<Turntable object={made.object} at={[0, 0, 0]} plate={made.half * 1.1} tall={1} mug={9 / cm} {yaw} {pitch} />
				{:else}
					<Turntable object={preview.object} at={[center.x, floor, center.z]} {plate} tall={high.top - floor} {yaw} {pitch} />
				{/if}
			</Canvas>
			{#if busy}
				<div class="wait" role="status">
					<p class="slip">{busy.words}</p>
					<progress max="1" value={busy.done ?? undefined} aria-label={busy.words}></progress>
				</div>
			{/if}
		</div>
		{#if stage === 'size'}
			<form class="sheet" id="scan-size" onsubmit={add}>
				<label class="line"><span>Name</span><input bind:value={name} maxlength={MAX_NAME} required placeholder="Bunny" autocomplete="off" /></label>
				<label class="line"><span>Height, cm</span><input class="short" type="number" inputmode="decimal" min={SCAN_HEIGHT.min} max={tallest} step="0.5" bind:value={height} required /></label>
				<input type="range" aria-label="Height" min={SCAN_HEIGHT.min} max={tallest} step="0.5" bind:value={height} oninput={() => (turning = false)} />
				<p class="note">About {Math.round((made?.half ?? 0) * cm * 2)} cm wide.{tallest < SCAN_HEIGHT.max ? ` It can be up to ${tallest} cm tall here, or it would fill the room.` : ''}</p>
			</form>
		{:else if stage === 'stand'}
			<div class="sheet" inert={!!busy}>
				<div class="two">
					<button class="cap-btn light" onclick={() => quarterTurn('forward')}><Icon name="tip-forward" />Tip forward</button>
					<button class="cap-btn light" onclick={() => quarterTurn('side')}><Icon name="tip-side" />Tip sideways</button>
				</div>
				<label class="line"><span>Lean forward</span><input type="range" min="-30" max="30" step="0.5" bind:value={() => seen.forward, (v) => tilt(v, seen.side)} /></label>
				<label class="line"><span>Lean sideways</span><input type="range" min="-30" max="30" step="0.5" bind:value={() => seen.side, (v) => tilt(seen.forward, v)} /></label>
			</div>
		{:else}
			<div class="sheet" inert={!!busy}>
				<label class="line"><span>Sink it</span><input type="range" min="0" max="0.6" step="0.002" bind:value={sink} oninput={() => (turning = false)} /></label>
				<label class="line"><span>Smaller plate</span><input type="range" min="0" max="0.95" step="0.005" bind:value={() => 1 - keep, (v) => ((keep = 1 - v), (turning = false))} /></label>
				<div class="line" role="group" aria-label="Slide it on the plate">
					<span>Slide it</span>
					<span class="pads">
						<button class="cap-btn light" onclick={() => slide(-1, 0)} aria-label="Slide left"><Icon name="chevron-left" /></button>
						<button class="cap-btn light" onclick={() => slide(1, 0)} aria-label="Slide right"><Icon name="chevron-right" /></button>
						<button class="cap-btn light" onclick={() => slide(0, -1)} aria-label="Slide back"><Icon name="chevron-up" /></button>
						<button class="cap-btn light" onclick={() => slide(0, 1)} aria-label="Slide forward"><Icon name="chevron-down" /></button>
					</span>
				</div>
			</div>
		{/if}
		<div class="cap-bar">
			<button class="cap-btn quiet" onclick={back}><Icon name="arrow-left" size={18} />{busy ? 'Stop' : 'Back'}</button>
			{#if stage === 'size'}
				<button class="cap-btn" form="scan-size">Put it in the room</button>
			{:else if stage === 'stand'}
				<button class="cap-btn" onclick={() => ((stage = 'trim'), (error = null))}>It stands well</button>
			{:else}
				<button class="cap-btn" onclick={make} disabled={!!busy}>Cut it out</button>
			{/if}
		</div>
	{/if}
	{#if error}
		<div class="problem" role="alert">
			<span>{error}</span>
			<button aria-label="Dismiss" onclick={() => (error = null)}><Icon name="close" size={18} /></button>
		</div>
	{/if}
</dialog>

<style>
	dialog { width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; border: 0; padding: env(safe-area-inset-top, 0px) 0 0; }
	dialog:focus { outline: none; }
	dialog:not([open]) { display: none; }
	.intro { flex: 1; min-height: 0; overflow-y: auto; display: grid; place-items: center; padding: 1rem; }
	.card { box-sizing: border-box; width: 100%; max-width: 25rem; padding: 1.4rem 1.5rem 1.6rem; display: grid; gap: 0.9rem; justify-items: center; }
	.card svg:first-child { width: min(13rem, 70%); }
	h2 { margin: 0; font-size: 1.25rem; text-align: center; }
	ol { margin: 0; padding-left: 1.3rem; display: grid; gap: 0.5rem; font-size: 0.98rem; line-height: 1.4; }
	ol li::marker { font-family: var(--hand); font-weight: 700; color: var(--thread); }
	.pick { position: relative; min-height: 3.1rem; cursor: pointer; }
	.pick input { position: absolute; inset: 0; width: 100%; opacity: 0; cursor: pointer; }
	.pick input::file-selector-button { cursor: pointer; }
	.pick:has(input:focus-visible) { outline: 3px solid var(--ink); outline-offset: 3px; }
	.pick.off { opacity: 0.7; }
	.view { position: relative; flex: 1; min-height: 0; touch-action: none; cursor: grab; user-select: none; -webkit-user-select: none; }
	.view:active { cursor: grabbing; }
	.view:focus-visible { outline: 3px solid #f0c987; outline-offset: -4px; }
	.wait { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 0.7rem; background: rgba(44, 33, 26, 0.55); }
	progress { width: 12rem; height: 0.7rem; accent-color: var(--accent); }
	.sheet { display: grid; gap: 0.45rem; padding: 0.7rem 1rem 0.9rem; width: 100%; max-width: 32rem; box-sizing: border-box; margin: 0 auto; }
	.two { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; }
	.line { display: flex; align-items: center; gap: 0.8rem; min-height: 2.75rem; }
	.line > span:first-child { flex: 0 0 7.2rem; font: 600 0.95rem var(--hand); }
	.line input { flex: 1; min-width: 0; min-height: 2.75rem; box-sizing: border-box; padding: 0 0.7rem; }
	input[type='range'] { width: 100%; min-height: 2.75rem; padding: 0; accent-color: var(--accent); }
	.line .short { flex: 0 0 6rem; }
	.pads { flex: 1; display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.4rem; }
	.pads .cap-btn { padding: 0; }
	.note { margin: 0; font-size: 0.9rem; color: #eadcc1; }
	.problem { position: absolute; left: 1rem; right: 1rem; bottom: calc(6rem + env(safe-area-inset-bottom)); z-index: 2; margin: 0 auto; max-width: 24rem; box-sizing: border-box; display: flex; align-items: center; gap: 0.5rem; background: #f7e3d6; color: #8a3a22; border: 1.5px solid var(--thread); padding: 0.75rem 0.5rem 0.75rem 1rem; border-radius: 0.3rem; font-size: 0.92rem; line-height: 1.4; box-shadow: 0 8px 20px rgba(0, 0, 0, 0.3); }
	.problem span { flex: 1; }
	.problem button { flex: none; display: grid; place-items: center; width: 2.75rem; height: 2.75rem; padding: 0; border: 0; background: none; color: inherit; }
</style>
