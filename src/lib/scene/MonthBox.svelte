<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion, Tween } from 'svelte/motion';
	import { onDestroy, untrack } from 'svelte';
	import { Color } from 'three';
	import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
	import type { Vec3 } from '#lib/shared/types';
	import { OPEN_BOX_POS, boxLabel } from './constants';
	import { labelTexture } from './labelTexture';
	import { BOX_AT_REST, BOX_D as D, BOX_H as H, BOX_W as W, boxHop, HOP_SECONDS, MAX_STEP } from './slots';

	let {
		monthKey,
		color,
		slot,
		hasItems,
		open,
		celebrating = 0,
		onpress
	}: { monthKey: string; color: string; slot: Vec3; hasItems: boolean; open: boolean; /** Changes to a new non-zero number each time a keepsake is saved into this box. */ celebrating?: number; onpress: () => void } = $props();

	const t = new Tween(0, { duration: 500, easing: cubicOut });
	$effect(() => {
		void t.set(open ? 1 : 0, prefersReducedMotion.current ? { duration: 0 } : undefined);
	});

	const label = labelTexture([{ text: boxLabel(monthKey), size: 46, y: 64 }], '#f6ecd6');
	const boxShape = new RoundedBoxGeometry(W, H, D, 2, 0.5);
	const lidShape = new RoundedBoxGeometry(W + 1, 2, D + 1, 2, 0.5);
	onDestroy(() => {
		label.dispose();
		boxShape.dispose();
		lidShape.dispose();
	});

	// A keepsake was saved into this box: hop with the lid popping open. The task only runs meanwhile.
	let hop = $state.raw(BOX_AT_REST);
	let hopTime = 0;
	const hopTask = useTask(
		(dt) => {
			hopTime += Math.min(dt, MAX_STEP);
			hop = boxHop(hopTime);
			if (hopTime >= HOP_SECONDS) hopTask.stop();
		},
		{ autoStart: false }
	);
	$effect(() => {
		if (!celebrating) return;
		untrack(() => {
			if (prefersReducedMotion.current) return;
			hopTime = 0;
			hopTask.start();
		});
	});

	const pos = $derived<Vec3>([
		slot[0] + (OPEN_BOX_POS[0] - slot[0]) * t.current,
		slot[1] + (OPEN_BOX_POS[1] + H / 2 - slot[1]) * t.current + Math.sin(Math.PI * t.current) * 18,
		slot[2] + (OPEN_BOX_POS[2] - slot[2]) * t.current
	]);
	// Empty months are paler, with a fainter label.
	const paint = $derived(hasItems ? color : `#${new Color(color).lerp(new Color('#e6d8c0'), 0.2).getHexString()}`);
	const lid = $derived(-Math.max(t.current * 1.75, hop.lid));
	const wide = $derived(1 / Math.sqrt(hop.stretch)); // keeps its volume while it squashes
</script>

<T.Group position={pos}>
	<!-- Squash from the bottom, so the box stays on its shelf. -->
	<T.Group position.y={hop.y - (H / 2) * (1 - hop.stretch)} scale={[wide, hop.stretch, wide]}>
		<T.Mesh geometry={boxShape} dispose={false} castShadow receiveShadow onclick={onpress}>
			<T.MeshStandardMaterial color={paint} roughness={0.85} />
		</T.Mesh>
		<T.Mesh position={[0, 0, D / 2 + 0.05]} onclick={onpress}>
			<T.PlaneGeometry args={[13.5, 6.8]} />
			<T.MeshBasicMaterial map={label} transparent={!hasItems} opacity={hasItems ? 1 : 0.6} />
		</T.Mesh>
		{#if lid < 0}
			<!-- The box is solid; a dark top reads as its inside while the lid is up. -->
			<T.Mesh position={[0, H / 2 + 0.05, 0]} rotation.x={-Math.PI / 2}>
				<T.PlaneGeometry args={[W - 1.6, D - 1.6]} />
				<T.MeshStandardMaterial color="#4a3426" roughness={1} />
			</T.Mesh>
		{/if}
		<!-- lid, hinged at the back edge -->
		<T.Group position={[0, H / 2, -D / 2]} rotation.x={lid}>
			<T.Mesh geometry={lidShape} dispose={false} position={[0, 0.2, D / 2]} castShadow onclick={onpress}>
				<T.MeshStandardMaterial color={paint} roughness={0.8} />
			</T.Mesh>
		</T.Group>
	</T.Group>
</T.Group>
