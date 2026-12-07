<script lang="ts">
	import { onMount } from 'svelte';
	import { CaptureError, MESSAGES } from '../decode';
	import { bitmapToPixels, drawPixels } from '../pixels';
	import { applyMaskAndCrop, outlineFromMask } from '../cutout/contour';
	import { cutoutMask, loadCutoutModel } from '../cutout/model';
	import type { Pixels } from '../warp';

	let {
		bitmap,
		onresult,
		oncancel
	}: {
		bitmap: ImageBitmap;
		onresult: (r: { pixels: Pixels; outline: [number, number][] }) => void;
		oncancel: () => void;
	} = $props();

	let progress = $state(0);
	let status = $state<'loading' | 'running' | 'preview' | 'error'>('loading');
	let message = $state('');
	let result: { pixels: Pixels; outline: [number, number][] } | null = null;
	let canvas: HTMLCanvasElement | undefined = $state();

	onMount(async () => {
		try {
			await loadCutoutModel((f) => (progress = f));
			status = 'running';
			const { mask, width, height } = await cutoutMask(bitmap);
			const found = outlineFromMask(mask, width, height);
			if (!found) {
				status = 'error';
				message = "Couldn't find the item. Try a plainer background, or use corner crop.";
				return;
			}
			result = { pixels: applyMaskAndCrop(bitmapToPixels(bitmap), mask, found.bbox), outline: found.outline };
			status = 'preview';
		} catch (e) {
			status = 'error';
			message = e instanceof CaptureError ? e.message : MESSAGES.model_unavailable;
		}
	});

	$effect(() => {
		if (status === 'preview' && canvas && result) drawPixels(canvas, result.pixels);
	});
</script>

<div class="cut">
	{#if status === 'loading'}
		<p>Loading the cut-out tool the first time…</p>
		<progress value={progress} max="1"></progress>
	{:else if status === 'running'}
		<p>Finding the shape…</p>
	{:else if status === 'error'}
		<p role="alert">{message}</p>
		<button onclick={oncancel}>Back to crop</button>
	{:else}
		<div class="checker"><canvas bind:this={canvas}></canvas></div>
		<div class="bar">
			<button class="ghost" onclick={oncancel}>Back to crop</button>
			<button onclick={() => result && onresult(result)}>Use this</button>
		</div>
	{/if}
</div>

<style>
	.cut { position: fixed; inset: 0; background: #1d1612; color: #f3ead8; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1rem; z-index: 50; padding: 1rem; }
	.checker { flex: 1; min-height: 0; display: grid; place-items: center; width: 100%; background: repeating-conic-gradient(#3a2e26 0% 25%, #2a211b 0% 50%) 0 / 24px 24px; }
	canvas { max-width: 100%; max-height: 100%; }
	.bar { display: flex; justify-content: space-between; width: 100%; }
	.ghost { background: none; border: none; color: inherit; font-size: 1rem; }
</style>
