<script lang="ts">
	import { pixelateRects, type Rect } from '../blur';
	import { drawPixels } from '../pixels';
	import type { Pixels } from '../warp';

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

<div class="blur">
	<p>Hide card numbers, names or addresses? Drag over them to blur.</p>
	<div class="stage">
		<div class="wrap" onpointerdown={down} onpointermove={move} onpointerup={up} role="presentation">
			<canvas bind:this={canvas}></canvas>
			{#each [...rects, ...(drawing ? [drawing] : [])] as r, i (i)}
				<div class="rect" style="left:{pct(Math.min(r.x, r.x + r.w), pixels.width)};top:{pct(Math.min(r.y, r.y + r.h), pixels.height)};width:{pct(Math.abs(r.w), pixels.width)};height:{pct(Math.abs(r.h), pixels.height)}"></div>
			{/each}
		</div>
	</div>
	<div class="bar">
		<button class="ghost" onclick={() => ondone(pixels)}>Skip</button>
		<button class="ghost" onclick={() => rects.pop()} disabled={!rects.length}>Undo</button>
		<button onclick={() => ondone(rects.length ? pixelateRects(pixels, $state.snapshot(rects)) : pixels)}>Next</button>
	</div>
</div>

<style>
	.blur { position: fixed; inset: 0; background: #1d1612; color: #f3ead8; display: flex; flex-direction: column; z-index: 50; }
	p { text-align: center; margin: 0.75rem; }
	.stage { flex: 1; min-height: 0; display: grid; place-items: center; padding: 0 1rem; }
	.wrap { position: relative; max-width: 100%; max-height: 100%; touch-action: none; background: repeating-conic-gradient(#3a2e26 0% 25%, #2a211b 0% 50%) 0 / 24px 24px; }
	canvas { display: block; max-width: 100%; max-height: 70vh; }
	.rect { position: absolute; border: 2px dashed #e8a85a; background: rgba(232, 168, 90, 0.25); pointer-events: none; }
	.bar { display: flex; justify-content: space-between; align-items: center; padding: 1rem; }
	.ghost { background: none; border: none; color: inherit; font-size: 1rem; }
</style>
