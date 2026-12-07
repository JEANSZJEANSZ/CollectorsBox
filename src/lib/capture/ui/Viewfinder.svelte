<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import Icon from '#lib/ui/Icon.svelte';

	let { title, onphoto, onclose }: { title: string; onphoto: (f: Blob) => void; onclose: () => void } = $props();

	type Status = 'starting' | 'live' | 'denied' | 'unavailable';

	let video: HTMLVideoElement | undefined = $state();
	let stream: MediaStream | null = null;
	let destroyed = false;
	let status = $state<Status>('starting');
	let needsTap = $state(false);
	let cameraInput: HTMLInputElement | undefined = $state();
	let galleryInput: HTMLInputElement | undefined = $state();

	function stop() {
		stream?.getTracks().forEach((t) => t.stop());
		stream = null;
	}

	async function markLiveWhenReady(v: HTMLVideoElement) {
		if (v.videoWidth === 0) {
			await new Promise<void>((resolve) => {
				const done = () => {
					v.removeEventListener('loadedmetadata', done);
					resolve();
				};
				v.addEventListener('loadedmetadata', done);
				setTimeout(done, 4000);
			});
		}
		if (!destroyed && v.videoWidth > 0) status = 'live';
		else if (!destroyed) status = 'unavailable';
	}

	onMount(async () => {
		if (!navigator.mediaDevices?.getUserMedia) {
			status = 'unavailable';
			return;
		}
		let s: MediaStream;
		try {
			s = await navigator.mediaDevices.getUserMedia({
				video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
				audio: false
			});
		} catch (e) {
			status = (e as DOMException)?.name === 'NotAllowedError' || (e as DOMException)?.name === 'SecurityError' ? 'denied' : 'unavailable';
			return;
		}
		if (destroyed) {
			s.getTracks().forEach((t) => t.stop());
			return;
		}
		stream = s;
		const v = video;
		if (!v) {
			stop();
			status = 'unavailable';
			return;
		}
		v.srcObject = s;
		try {
			await v.play();
		} catch {
			needsTap = true; // iOS autoplay edge case: play() has to come from a tap
		}
		if (!needsTap) await markLiveWhenReady(v);
	});
	onDestroy(() => {
		destroyed = true;
		stop();
	});

	async function tapStart() {
		if (!video) return;
		try {
			await video.play();
			needsTap = false;
			await markLiveWhenReady(video);
		} catch {
			needsTap = false;
			status = 'unavailable';
		}
	}

	function shoot() {
		if (!video || status !== 'live' || video.videoWidth === 0) return;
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
	<!-- One video element, always mounted, so the stream is never attached to a node that gets thrown away. -->
	<!-- svelte-ignore a11y_media_has_caption -->
	<video bind:this={video} autoplay playsinline muted class:on={status === 'live'}></video>

	<p class="title"><span>{title}</span></p>

	{#if status === 'live'}
		<div class="guide" aria-hidden="true">
			<i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i>
		</div>
		<p class="guide-cap">Fit your keepsake inside the frame</p>
	{:else if status === 'starting'}
		<div class="mid">
			{#if needsTap}
				<button class="cap-btn" onclick={tapStart}><Icon name="camera" size={18} />Tap to start camera</button>
			{:else}
				<p class="msg">Starting camera&hellip;</p>
			{/if}
		</div>
	{:else}
		<div class="mid nocam">
			<span class="nocam-icon"><Icon name="camera" size={34} /></span>
			<p class="msg">
				{status === 'denied'
					? 'Camera access is off. You can allow it in your browser settings, or pick a photo instead.'
					: 'No camera available here. Pick a photo to start.'}
			</p>
		</div>
	{/if}

	<div class="bar">
		<div class="side start">
			<button class="cap-btn light" onclick={onclose}><Icon name="close" size={18} />Cancel</button>
		</div>
		<div class="center">
			{#if status === 'live' || status === 'starting'}
				<button class="shutter" aria-label="Take photo" disabled={status !== 'live'} onclick={shoot}><span></span></button>
			{:else}
				<button class="cap-btn big" onclick={() => cameraInput?.click()}><Icon name="camera" size={20} />Take a photo</button>
			{/if}
		</div>
		<div class="side end">
			<button class="cap-btn light" onclick={() => galleryInput?.click()}><Icon name="image" size={18} />Gallery</button>
		</div>
	</div>
	<input bind:this={cameraInput} data-testid="capture-camera-input" type="file" accept="image/*" capture="environment" hidden onchange={picked} />
	<input bind:this={galleryInput} data-testid="capture-gallery-input" type="file" accept="image/*" hidden onchange={picked} />
</div>

<style>
	.vf { background: #1f1712; overflow: hidden; padding-top: 0; }
	video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; background: #1f1712; opacity: 0; }
	video.on { opacity: 1; }
	.title {
		position: absolute; top: 0; left: 0; right: 0; z-index: 2; margin: 0; text-align: center;
		padding: max(0.9rem, env(safe-area-inset-top)) 1.25rem 1.6rem;
		background: linear-gradient(to bottom, rgba(31, 23, 18, 0.75), transparent);
		pointer-events: none;
	}
	.title span { font-weight: 700; font-size: 0.98rem; color: #fbf4e4; padding: 0.35rem 0.9rem; border-radius: 999px; background: rgba(31, 23, 18, 0.45); }
	.mid { position: absolute; inset: 0; z-index: 1; display: grid; place-content: center; justify-items: center; gap: 0.9rem; text-align: center; padding: 1.5rem; }
	.msg { margin: 0; color: #eadcc1; max-width: 22rem; line-height: 1.45; }
	.nocam-icon { display: grid; place-items: center; width: 5rem; height: 5rem; border-radius: 50%; background: rgba(251, 244, 228, 0.1); color: var(--band); }
	.guide { position: absolute; z-index: 1; left: 50%; top: 46%; width: 78%; aspect-ratio: 4 / 3; max-height: 60%; transform: translate(-50%, -50%); pointer-events: none; }
	.guide i { position: absolute; width: 2.2rem; height: 2.2rem; border: 3px solid rgba(251, 244, 228, 0.85); }
	.tl { top: 0; left: 0; border-right: 0 !important; border-bottom: 0 !important; border-top-left-radius: 1rem; }
	.tr { top: 0; right: 0; border-left: 0 !important; border-bottom: 0 !important; border-top-right-radius: 1rem; }
	.bl { bottom: 0; left: 0; border-right: 0 !important; border-top: 0 !important; border-bottom-left-radius: 1rem; }
	.br { bottom: 0; right: 0; border-left: 0 !important; border-top: 0 !important; border-bottom-right-radius: 1rem; }
	.guide-cap { position: absolute; z-index: 1; left: 0; right: 0; top: calc(46% + 39% * 0.75 + 0.8rem); margin: 0; text-align: center; font-size: 0.85rem; color: #fbf4e4; text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6); pointer-events: none; }
	.bar {
		position: absolute; z-index: 2; left: 0; right: 0; bottom: 0;
		display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); column-gap: 0.4rem; align-items: center;
		padding: 2.5rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom));
		background: linear-gradient(to top, rgba(31, 23, 18, 0.88) 55%, transparent);
	}
	.side { display: flex; }
	.side.start { justify-content: flex-start; }
	.side.end { justify-content: flex-end; }
	.center { display: flex; justify-content: center; }
	.cap-btn { min-height: 2.75rem; min-width: 2.75rem; }
	.side .cap-btn { padding: 0 0.8rem; }
	.cap-btn :global(svg) { flex-shrink: 0; }
	.cap-btn.big { min-height: 3.25rem; padding: 0 1rem; background: var(--paper); color: var(--dark); }
	.cap-btn.big:hover { background: #fff8e8; }
	.shutter { width: 4.75rem; height: 4.75rem; padding: 0; border-radius: 50%; border: 4px solid var(--paper); background: var(--dark); display: grid; place-items: center; cursor: pointer; }
	.shutter span { width: 3.4rem; height: 3.4rem; border-radius: 50%; background: var(--accent); transition: transform 120ms ease; }
	.shutter:active:not(:disabled) span { transform: scale(0.88); }
	.shutter:disabled { opacity: 0.5; cursor: default; }
	@media (prefers-reduced-motion: reduce) { .shutter span { transition: none; } }
</style>
