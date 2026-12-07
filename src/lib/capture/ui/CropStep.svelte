<script lang="ts">
	import { untrack } from 'svelte';
	import type { Pt } from '../homography';
	import { defaultCorners } from '../warp';
	import Icon from '#lib/ui/Icon.svelte';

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

<div class="cap crop">
	<p class="cap-hint">Drag the corners onto the edges of your keepsake.</p>
	<div class="cap-stage stage">
		<div class="fit" bind:clientWidth={boxW} bind:clientHeight={boxH}>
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
	</div>
	{#if oncutout}
		<div class="cut"><button class="cap-btn light" onclick={oncutout}><Icon name="scissors" size={18} />Cut out shape</button></div>
	{/if}
	<div class="cap-bar">
		<button class="cap-btn quiet" onclick={onback}><Icon name="arrow-left" size={18} />Retake</button>
		<button class="cap-btn" onclick={() => onconfirm($state.snapshot(corners))}>Looks good</button>
	</div>
</div>

<style>
	.stage { padding: 1.5rem; }
	.fit { position: relative; align-self: stretch; justify-self: stretch; min-width: 0; min-height: 0; }
	.cut { display: flex; justify-content: center; padding: 0.25rem 1rem 0.9rem; }
	.wrap { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); touch-action: none; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45); }
	svg { position: absolute; inset: 0; pointer-events: none; }
	polygon { fill: rgba(240, 201, 135, 0.16); stroke: #f0c987; stroke-width: 2; stroke-dasharray: 7 5; }
	.handle { position: absolute; width: 2.75rem; height: 2.75rem; margin: -1.375rem 0 0 -1.375rem; border-radius: 50%; background: rgba(240, 201, 135, 0.35); border: 3px solid #f0c987; box-sizing: border-box; touch-action: none; }
	.handle::after { content: ''; position: absolute; inset: 0.7rem; border-radius: 50%; background: #fbf4e4; }
</style>
