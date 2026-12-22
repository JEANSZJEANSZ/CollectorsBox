<script lang="ts">
	import './capture.css';
	import { onDestroy } from 'svelte';
	import { encodeSet } from '../encode';
	import Icon from '#lib/ui/Icon.svelte';
	import { CaptureError, decodeImage, MESSAGES } from '../decode';
	import type { Pt } from '../homography';
	import { newItemMeta } from '../submit';
	import { outputSize, warpQuad, type Pixels } from '../warp';
	import { bitmapToPixels } from '../pixels';
	import { fitBack } from '../fitBack';
	import { enqueueItem, failedItems, flushQueue } from '#lib/offline/queue';
	import type { ItemDTO, Kind, NewItemMeta } from '#lib/shared/types';
	import BackStep from './BackStep.svelte';
	import BlurStep from './BlurStep.svelte';
	import CropStep from './CropStep.svelte';
	import CutoutStep from './CutoutStep.svelte';
	import DetailsStep, { type Details } from './DetailsStep.svelte';
	import Viewfinder from './Viewfinder.svelte';

	let {
		onsaved,
		onclose
	}: { onsaved: (r: ItemDTO | { queued: true; meta: NewItemMeta } | { rejected: true; meta: NewItemMeta }) => void; onclose: () => void } = $props();

	type Step = 'camera' | 'crop' | 'cutout' | 'blur' | 'back' | 'details';
	let step = $state<Step>('camera');
	let target = $state<'front' | 'back'>('front');
	let bitmap = $state<ImageBitmap | null>(null);
	let front = $state.raw<{ pixels: Pixels; kind: Kind; outline: [number, number][] | null } | null>(null);
	let back = $state.raw<Pixels | null>(null);
	let error = $state<string | null>(null);
	let saving = $state(false);

	/** Swap in a new bitmap and release the previous one's pixels. */
	function setBitmap(next: ImageBitmap | null) {
		bitmap?.close();
		bitmap = next;
	}
	onDestroy(() => setBitmap(null));

	async function photo(file: Blob) {
		error = null;
		try {
			setBitmap(await decodeImage(file));
			step = 'crop';
		} catch (e) {
			error = e instanceof CaptureError ? e.message : MESSAGES.unsupported_format;
		}
	}

	function cropped(corners: Pt[]) {
		const size = outputSize(corners, 1024);
		const flat = warpQuad(bitmapToPixels(bitmap!), corners, size.width, size.height);
		if (target === 'front') {
			front = { pixels: flat, kind: 'card', outline: null };
			step = 'blur';
		} else {
			back = flat;
			step = 'details';
		}
	}

	function cutResult(r: { pixels: Pixels; outline: [number, number][] }) {
		if (target === 'back') {
			back = fitBack(r.pixels, front!.pixels, front!.kind);
			step = 'details';
			return;
		}
		front = { pixels: r.pixels, kind: 'cutout', outline: r.outline };
		step = 'blur';
	}

	function blurred(p: Pixels) {
		front = { ...front!, pixels: p };
		step = 'back';
	}

	async function save(d: Details) {
		if (!front) return;
		saving = true;
		error = null;
		try {
			const meta = newItemMeta({
				kind: front.kind,
				title: d.title,
				note: d.note,
				tag: d.tag,
				isPrivate: d.isPrivate,
				size: d.size,
				aspect: front.pixels.width / front.pixels.height,
				outline: front.outline,
				itemDate: d.itemDate,
				hasBack: back !== null
			});
			const files = await encodeSet(front.pixels, back);
			await enqueueItem({ meta, files });
			const { uploaded } = await flushQueue();
			const saved = uploaded.find((i) => i.id === meta.id);
			if (saved) return onsaved(saved);
			const rejected = (await failedItems()).some((e) => e.meta.id === meta.id);
			onsaved(rejected ? { rejected: true, meta } : { queued: true, meta });
		} catch (e) {
			error = e instanceof CaptureError ? e.message : 'Something went wrong saving. Please try again.';
			saving = false;
		}
	}
</script>

{#if step === 'camera'}
	<Viewfinder title={target === 'front' ? 'Snap your keepsake' : 'Snap the back'} onphoto={photo} {onclose} />
{:else if step === 'crop' && bitmap}
	<CropStep
		{bitmap}
		onconfirm={cropped}
		oncutout={() => (step = 'cutout')}
		onback={() => (step = 'camera')}
	/>
{:else if step === 'cutout' && bitmap}
	<CutoutStep {bitmap} onresult={cutResult} oncancel={() => (step = 'crop')} />
{:else if step === 'blur' && front}
	<BlurStep pixels={front.pixels} ondone={blurred} />
{:else if step === 'back'}
	<BackStep onsnap={() => { target = 'back'; step = 'camera'; }} onskip={() => (step = 'details')} />
{:else if step === 'details'}
	<DetailsStep {saving} onsave={save} onback={() => (step = 'back')} />
{/if}

{#if error}
	<div class="err" role="alert">
		<span>{error}</span>
		<button type="button" class="err-x" aria-label="Dismiss" onclick={() => (error = null)}><Icon name="close" size={18} /></button>
	</div>
{/if}

<style>
	.err { position: fixed; left: 1rem; right: 1rem; bottom: calc(6.5rem + env(safe-area-inset-bottom)); z-index: 60; margin: 0 auto; max-width: 22rem; box-sizing: border-box; display: flex; align-items: center; gap: 0.5rem; background: #f7e3d6; color: #8a3a22; border: 1.5px solid var(--thread); padding: 0.75rem 0.5rem 0.75rem 1rem; border-radius: 0.3rem; font-size: 0.92rem; line-height: 1.4; box-shadow: 0 8px 20px rgba(0, 0, 0, 0.3); }
	.err span { flex: 1; text-align: left; }
	.err-x { flex: none; display: grid; place-items: center; width: 2.25rem; height: 2.25rem; padding: 0; border: 0; background: transparent; color: inherit; cursor: pointer; }
</style>
