<script lang="ts">
	import { onDestroy, onMount } from 'svelte';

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

<div class="vf">
	<p class="title">{title}</p>
	{#if live}
		<!-- svelte-ignore a11y_media_has_caption -->
		<video bind:this={video} playsinline muted></video>
	{:else}
		<video bind:this={video} playsinline muted hidden></video>
		<div class="nocam">
			<p>Pick a photo to start.</p>
			<button onclick={() => fileInput?.click()}>Take or choose a photo</button>
		</div>
	{/if}
	<div class="bar">
		<button class="ghost" onclick={onclose}>Cancel</button>
		{#if live}<button class="shutter" aria-label="Take photo" onclick={shoot}></button>{:else}<span></span>{/if}
		<button class="ghost" onclick={() => fileInput?.click()}>Gallery</button>
	</div>
	<input bind:this={fileInput} type="file" accept="image/*" capture="environment" hidden onchange={picked} />
</div>

<style>
	.vf { position: fixed; inset: 0; background: #1d1612; color: #f3ead8; display: flex; flex-direction: column; z-index: 50; }
	.title { text-align: center; margin: 0.75rem; }
	video { flex: 1; min-height: 0; width: 100%; object-fit: cover; }
	.nocam { flex: 1; display: grid; place-content: center; gap: 0.5rem; text-align: center; }
	.bar { display: flex; justify-content: space-between; align-items: center; padding: 1rem; }
	.shutter { width: 4.5rem; height: 4.5rem; border-radius: 50%; border: 4px solid #f3ead8; background: #e8a85a; }
	.ghost { background: none; border: none; color: inherit; font-size: 1rem; }
</style>
