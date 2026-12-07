<script lang="ts">
	import { pixelateRects, type Rect } from '../blur';
	import { drawPixels } from '../pixels';
	import type { Pixels } from '../warp';
	import Icon from '#lib/ui/Icon.svelte';

	let { pixels, ondone }: { pixels: Pixels; ondone: (p: Pixels) => void } = $props();

	let canvas: HTMLCanvasElement | undefined = $state();
	let rects = $state<Rect[]>([]);
	let drawing = $state<Rect | null>(null);

	$effect(() => {
		if (canvas) drawPixels(canvas, pixels);
	});

	function pt(e: PointerEvent) {
		const r = canvas!.getBoundingClientRect();
		return { x: ((e.clientX - r.left) / r.width) * pixels.width, y: ((e.clientY - r.top) / r.height) * pixels.height };
	}
	function down(e: PointerEvent) {
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		const p = pt(e);
		drawing = { x: p.x, y: p.y, w: 0, h: 0 };
	}
	function move(e: PointerEvent) {
		if (!drawing) return;
		const p = pt(e);
		drawing = { ...drawing, w: p.x - drawing.x, h: p.y - drawing.y };
	}
	function up() {
		if (drawing && Math.abs(drawing.w) > 4 && Math.abs(drawing.h) > 4) {
			rects.push({
				x: Math.min(drawing.x, drawing.x + drawing.w),
				y: Math.min(drawing.y, drawing.y + drawing.h),
				w: Math.abs(drawing.w),
				h: Math.abs(drawing.h)
			});
		}
		drawing = null;
	}
	const pct = (v: number, total: number) => `${(v / total) * 100}%`;
</script>

<div class="cap blur">
	<p class="cap-hint">Hide card numbers, names or addresses? Drag over them to blur.</p>
	<div class="cap-stage stage">
		<div class="wrap cap-checker" onpointerdown={down} onpointermove={move} onpointerup={up} role="presentation">
			<canvas bind:this={canvas}></canvas>
			{#each [...rects, ...(drawing ? [drawing] : [])] as r, i (i)}
				<div class="rect" style="left:{pct(Math.min(r.x, r.x + r.w), pixels.width)};top:{pct(Math.min(r.y, r.y + r.h), pixels.height)};width:{pct(Math.abs(r.w), pixels.width)};height:{pct(Math.abs(r.h), pixels.height)}"></div>
			{/each}
		</div>
	</div>
	<div class="cap-bar">
		<button class="cap-btn quiet" onclick={() => ondone(pixels)}>Skip</button>
		<button class="cap-btn quiet" onclick={() => rects.pop()} disabled={!rects.length}><Icon name="undo" size={18} />Undo</button>
		<button class="cap-btn" onclick={() => ondone(rects.length ? pixelateRects(pixels, $state.snapshot(rects)) : pixels)}>Next</button>
	</div>
</div>

<style>
	.wrap { position: relative; max-width: 100%; max-height: 100%; touch-action: none; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45); cursor: crosshair; }
	canvas { display: block; max-width: 100%; max-height: 70vh; }
	.rect { position: absolute; border: 2px dashed #f0c987; background: rgba(240, 201, 135, 0.25); pointer-events: none; }
</style>
