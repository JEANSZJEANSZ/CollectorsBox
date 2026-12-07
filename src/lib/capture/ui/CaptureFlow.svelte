<script lang="ts">
	import './capture.css';
	import { onDestroy } from 'svelte';
	import { encodeSet } from '../encode';
	import { CaptureError, decodeImage, MESSAGES } from '../decode';
	import type { Pt } from '../homography';
	import { newItemMeta } from '../submit';
	import { outputSize, warpQuad, type Pixels } from '../warp';
	import { bitmapToPixels } from '../pixels';
	import { fitBack } from '../fitBack';
	import { enqueueItem, flushQueue } from '#lib/offline/queue';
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
	}: { onsaved: (r: ItemDTO | { queued: true; meta: NewItemMeta }) => void; onclose: () => void } = $props();

	type Step = 'camera' | 'crop' | 'cutout' | 'blur' | 'back' | 'details';
	let step = $state<Step>('camera');
	let target = $state<'front' | 'back'>('front');
	let bitmap = $state<ImageBitmap | null>(null);
	let front = $state<{ pixels: Pixels; kind: Kind; outline: [number, number][] | null } | null>(null);
	let back = $state<Pixels | null>(null);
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
			onsaved(saved ?? { queued: true, meta });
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

{#if error}<p class="err" role="alert">{error}</p>{/if}

<style>
	.err { position: fixed; left: 1rem; right: 1rem; bottom: 6rem; z-index: 60; margin: 0 auto; max-width: 22rem; box-sizing: border-box; background: #f7e3d6; color: #8a3a22; border: 1.5px solid #d96b4a; padding: 0.75rem 1rem; border-radius: 0.8rem; text-align: center; font-size: 0.92rem; line-height: 1.4; box-shadow: 0 8px 20px rgba(0, 0, 0, 0.3); }
</style>
