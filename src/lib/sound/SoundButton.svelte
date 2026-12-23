<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import { sound } from './sound.svelte.ts';

	/** The volume shows when the sound is switched on, and hides again when it is left alone. */
	let open = $state(false);
	let corner: HTMLElement;
	let timer: ReturnType<typeof setTimeout> | undefined;

	function show() {
		clearTimeout(timer);
		open = sound.on;
		timer = setTimeout(() => {
			if (corner?.contains(document.activeElement) && document.activeElement?.matches('input:focus-visible')) show();
			else open = false;
		}, 5000);
	}
	/** While it plays, the first tap brings the volume back and the next one switches the sound off. */
	function press() {
		if (!sound.on || open) sound.toggle();
		show();
	}
	onMount(() => {
		const stop = sound.begin();
		return () => {
			clearTimeout(timer);
			stop();
		};
	});
</script>

<svelte:window
	onpointerdown={(e) => {
		if (!corner.contains(e.target as Node)) open = false;
	}}
/>

<div class="corner" data-sound bind:this={corner} onpointerenter={(e) => e.pointerType === 'mouse' && show()} role="group" aria-label="Room sound">
	<button class="patch" aria-pressed={sound.on} aria-label="Sound" onclick={press}><Icon name={sound.on ? 'sound' : 'sound-off'} /></button>
	{#if open && sound.on}
		<label class="slip">
			Volume
			<input type="range" min="0" max="1" step="0.05" value={sound.volume} oninput={(e) => (sound.setVolume(e.currentTarget.valueAsNumber), show())} />
		</label>
	{/if}
</div>

<style>
	/* Under the last button of the top row, which has no space left on a phone. */
	.corner { position: fixed; top: calc(max(0.75rem, env(safe-area-inset-top)) + 3.4rem); right: 0.75rem; z-index: 12; display: grid; justify-items: end; gap: 0.5rem; pointer-events: none; }
	.corner > * { pointer-events: auto; }
	.patch { transform: rotate(1.2deg); }
	.patch[aria-pressed='false'] { color: var(--soft); }
	.slip { display: flex; align-items: center; gap: 0.6rem; min-height: 2.75rem; box-sizing: border-box; font-size: 0.9rem; }
	input { width: 7.5rem; min-height: 2rem; margin: 0; padding: 0; border: 0; background: none; }
	input:focus-visible { outline: 3px solid var(--ink); outline-offset: 2px; }
</style>
