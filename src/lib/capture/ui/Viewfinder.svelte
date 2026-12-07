<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import Icon from '#lib/ui/Icon.svelte';

	let { title, onphoto, onclose }: { title: string; onphoto: (f: Blob) => void; onclose: () => void } = $props();

	let video: HTMLVideoElement | undefined = $state();
	let stream: MediaStream | null = null;
	let live = $state(false);
	let fileInput: HTMLInputElement | undefined = $state();

	onMount(async () => {
		if (!navigator.mediaDevices?.getUserMedia) return;
		try {
			stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
			if (video) {
				video.srcObject = stream;
				await video.play();
				live = true;
			}
		} catch {
			live = false; // permission denied or no camera: the file input still works
		}
	});
	onDestroy(() => stream?.getTracks().forEach((t) => t.stop()));

	function shoot() {
		if (!video) return;
		const c = document.createElement('canvas');
		c.width = video.videoWidth;
		c.height = video.videoHeight;
		c.getContext('2d')!.drawImage(video, 0, 0);
		c.toBlob((b) => b && onphoto(b), 'image/jpeg', 0.92);
	}
	function picked(e: Event) {
		const f = (e.currentTarget as HTMLInputElement).files?.[0];
		if (f) onphoto(f);
	}
</script>

<div class="cap vf">
	<p class="cap-hint title">{title}</p>
	{#if live}
		<!-- svelte-ignore a11y_media_has_caption -->
		<video bind:this={video} playsinline muted></video>
	{:else}
		<video bind:this={video} playsinline muted hidden></video>
		<div class="nocam">
			<span class="nocam-icon"><Icon name="camera" size={34} /></span>
			<p>Pick a photo to start.</p>
			<button class="cap-btn" onclick={() => fileInput?.click()}>Take or choose a photo</button>
		</div>
	{/if}
	<div class="bar">
		<button class="cap-btn quiet" onclick={onclose}><Icon name="close" size={18} />Cancel</button>
		{#if live}<button class="shutter" aria-label="Take photo" onclick={shoot}><span></span></button>{:else}<span></span>{/if}
		<button class="cap-btn quiet" onclick={() => fileInput?.click()}><Icon name="image" size={18} />Gallery</button>
	</div>
	<input bind:this={fileInput} type="file" accept="image/*" capture="environment" hidden onchange={picked} />
</div>

<style>
	.vf { background: #2c211a; }
	.title { padding-bottom: 0.7rem; font-weight: 700; }
	video { flex: 1; min-height: 0; width: 100%; object-fit: cover; background: #1f1712; }
	.nocam { flex: 1; display: grid; place-content: center; justify-items: center; gap: 0.9rem; text-align: center; padding: 1.5rem; }
	.nocam p { margin: 0; color: #eadcc1; }
	.nocam-icon { display: grid; place-items: center; width: 5rem; height: 5rem; border-radius: 50%; background: rgba(251, 244, 228, 0.1); color: #f0c987; }
	.shutter { width: 4.5rem; height: 4.5rem; padding: 0; border-radius: 50%; border: 3px solid var(--dark); background: var(--paper); display: grid; place-items: center; cursor: pointer; }
	.shutter span { width: 3.3rem; height: 3.3rem; border-radius: 50%; background: var(--accent); transition: transform 120ms ease; }
	.shutter:active span { transform: scale(0.92); }
	@media (prefers-reduced-motion: reduce) { .shutter span { transition: none; } }
</style>
