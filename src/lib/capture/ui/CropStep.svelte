<script lang="ts">
	import { untrack } from 'svelte';
	import type { Pt } from '../homography';
	import { defaultCorners } from '../warp';

	let {
		bitmap,
		onconfirm,
		oncutout,
		onback
	}: { bitmap: ImageBitmap; onconfirm: (c: Pt[]) => void; oncutout: (() => void) | null; onback: () => void } = $props();

	let boxW = $state(0);
	let boxH = $state(0);
	let corners = $state<Pt[]>(untrack(() => defaultCorners(bitmap.width, bitmap.height)));
	let canvas: HTMLCanvasElement | undefined = $state();
	let wrap: HTMLDivElement | undefined = $state();
	const scale = $derived(boxW && boxH ? Math.min(boxW / bitmap.width, boxH / bitmap.height) : 1);
	const dw = $derived(bitmap.width * scale);
	const dh = $derived(bitmap.height * scale);

	$effect(() => {
		if (!canvas) return;
		canvas.width = bitmap.width;
		canvas.height = bitmap.height;
		canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
	});

	function drag(i: number, e: PointerEvent) {
		const target = e.currentTarget as HTMLElement;
		target.setPointerCapture(e.pointerId);
		const move = (ev: PointerEvent) => {
			const r = wrap!.getBoundingClientRect();
			corners[i] = {
				x: Math.min(bitmap.width, Math.max(0, (ev.clientX - r.left) / scale)),
				y: Math.min(bitmap.height, Math.max(0, (ev.clientY - r.top) / scale))
			};
		};
		const up = () => {
			target.removeEventListener('pointermove', move);
			target.removeEventListener('pointerup', up);
		};
		target.addEventListener('pointermove', move);
		target.addEventListener('pointerup', up);
	}
</script>

<div class="crop">
	<p>Drag the corners onto the edges of your keepsake.</p>
	<div class="stage" bind:clientWidth={boxW} bind:clientHeight={boxH}>
		<div class="wrap" bind:this={wrap} style="width:{dw}px;height:{dh}px">
			<canvas bind:this={canvas} style="width:100%;height:100%"></canvas>
			<svg width={dw} height={dh}>
				<polygon points={corners.map((c) => `${c.x * scale},${c.y * scale}`).join(' ')} />
			</svg>
			{#each corners as c, i (i)}
				<div class="handle" role="slider" tabindex="0" aria-label="Corner {i + 1}" aria-valuenow={0}
					style="left:{c.x * scale}px;top:{c.y * scale}px" onpointerdown={(e) => drag(i, e)}></div>
			{/each}
		</div>
	</div>
	<div class="bar">
		<button class="ghost" onclick={onback}>Retake</button>
		{#if oncutout}<button class="ghost" onclick={oncutout}>Cut out shape</button>{/if}
		<button onclick={() => onconfirm($state.snapshot(corners))}>Looks good</button>
	</div>
</div>

<style>
	.crop { position: fixed; inset: 0; background: #1d1612; color: #f3ead8; display: flex; flex-direction: column; z-index: 50; }
	p { text-align: center; margin: 0.75rem; }
	.stage { flex: 1; min-height: 0; display: grid; place-items: center; }
	.wrap { position: relative; touch-action: none; }
	svg { position: absolute; inset: 0; pointer-events: none; }
	polygon { fill: rgba(232, 168, 90, 0.18); stroke: #e8a85a; stroke-width: 2; }
	.handle { position: absolute; width: 2.4rem; height: 2.4rem; margin: -1.2rem 0 0 -1.2rem; border-radius: 50%; background: #e8a85a; border: 3px solid #f3ead8; touch-action: none; }
	.bar { display: flex; justify-content: space-between; align-items: center; padding: 1rem; gap: 0.5rem; }
	.ghost { background: none; border: none; color: inherit; font-size: 1rem; }
</style>
