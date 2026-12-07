<script lang="ts">
	import { onMount } from 'svelte';
	import { CaptureError, MESSAGES } from '../decode';
	import { bitmapToPixels, drawPixels } from '../pixels';
	import { applyMaskAndCrop, outlineFromMask } from '../cutout/contour';
	import { cutoutMask, loadCutoutModel } from '../cutout/model';
	import type { Pixels } from '../warp';
	import Icon from '#lib/ui/Icon.svelte';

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

<div class="cap cut">
	{#if status === 'loading'}
		<div class="msg">
			<p>Loading the cut-out tool the first time…</p>
			<progress value={progress} max="1"></progress>
		</div>
	{:else if status === 'running'}
		<div class="msg"><p>Finding the shape…</p></div>
	{:else if status === 'error'}
		<div class="msg">
			<p role="alert">{message}</p>
			<button class="cap-btn" onclick={oncancel}><Icon name="arrow-left" size={18} />Back to crop</button>
		</div>
	{:else}
		<div class="cap-stage"><div class="cap-checker checker"><canvas bind:this={canvas}></canvas></div></div>
		<div class="cap-bar">
			<button class="cap-btn quiet" onclick={oncancel}><Icon name="arrow-left" size={18} />Back to crop</button>
			<button class="cap-btn" onclick={() => result && onresult(result)}>Use this</button>
		</div>
	{/if}
</div>

<style>
	.msg { flex: 1; display: grid; place-content: center; justify-items: center; gap: 1.1rem; text-align: center; padding: 2rem; }
	.msg p { margin: 0; max-width: 20rem; line-height: 1.45; color: #eadcc1; }
	progress { width: 12rem; height: 0.5rem; accent-color: #f0c987; }
	.checker { display: grid; place-items: center; padding: 0.75rem; max-width: 100%; max-height: 100%; box-sizing: border-box; }
	canvas { display: block; max-width: 100%; max-height: 64vh; filter: drop-shadow(0 6px 10px rgba(0, 0, 0, 0.4)); }
</style>
