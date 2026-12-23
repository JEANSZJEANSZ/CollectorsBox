<script lang="ts">
	import { onDestroy } from 'svelte';
	import { useAmbience } from '#lib/scene/ambience.svelte.ts';
	import type { Decor } from '#lib/shared/decor';
	import { places } from '#lib/shared/pieces';
	import { mixFor, SILENCE } from './mix';
	import { sound } from './sound.svelte.ts';

	// Draws nothing: tells the sound what the weather, the hour and the candle are doing.
	let { decor }: { decor: Decor } = $props();
	const ambience = useAmbience();
	const night = $derived(Math.min(1, ambience.clear.bake[2]));
	/** It burns when the lamp is up, as in the room. */
	const candle = $derived(ambience.current.lampGlow > 0.3 && !!places(decor).candle);
	$effect(() => sound.setMix(mixFor(decor.weather, night, candle)));
	onDestroy(() => sound.setMix(SILENCE));
</script>
