<script lang="ts">
	import { untrack } from 'svelte';
	import { prefersReducedMotion, Tween } from 'svelte/motion';
	import { useTask } from '@threlte/core';
	import { useAmbience } from '../ambience.svelte.ts';
	import { FALLING } from './falling';
	import Falling from './Falling.svelte';
	import Fireflies from './Fireflies.svelte';
	import { lightningAt, type Weather } from './light';

	// What can be seen outside the window, between the glass and the sky. Clear weather draws nothing at all.
	let { weather }: { weather: Weather } = $props();
	const ambience = useAmbience();

	/** The old weather fades away before the new one fades in, so only one is ever drawn. */
	let shown = $state(untrack(() => weather));
	const strength = new Tween(1);
	$effect(() => {
		const next = weather;
		let changed = false;
		untrack(async () => {
			if (next === shown) return void strength.set(1, { duration: 400 });
			await strength.set(0, { duration: 400 });
			if (changed) return;
			shown = next;
			void strength.set(1, { duration: 700 });
		});
		return () => (changed = true);
	});

	const night = $derived(Math.min(1, ambience.clear.bake[2]));
	/** Fireflies come out at dusk. */
	const dark = $derived(Math.min(1, Math.max(0, (night - 0.3) / 0.4)));

	let storm = 0;
	useTask(
		(dt) => {
			storm += Math.min(dt, 0.1);
			const glow = lightningAt(storm);
			if (glow !== ambience.lightning) ambience.lightning = glow;
		},
		{ running: () => shown === 'storm' && !prefersReducedMotion.current, autoInvalidate: false }
	);
	$effect(() => {
		if (shown === 'storm' && !prefersReducedMotion.current) return () => (ambience.lightning = 0);
	});
</script>

{#if shown in FALLING}
	{#key shown}
		<Falling kind={shown as keyof typeof FALLING} strength={strength.current} {night} />
	{/key}
{:else if shown === 'fireflies' && dark > 0}
	<Fireflies strength={strength.current * dark} />
{/if}
