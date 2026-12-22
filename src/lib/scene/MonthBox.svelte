<script lang="ts">
	import { T } from '@threlte/core';
	import { cubicOut } from 'svelte/easing';
	import { Tween } from 'svelte/motion';
	import { onDestroy } from 'svelte';
	import type { Vec3 } from '#lib/shared/types';
	import { OPEN_BOX_POS, boxLabel } from './constants';
	import { labelTexture } from './labelTexture';

	let {
		monthKey,
		color,
		slot,
		hasItems,
		open,
		celebrating = 0,
		onpress
	}: { monthKey: string; color: string; slot: Vec3; hasItems: boolean; open: boolean; /** Changes to a new non-zero number each time a keepsake is saved into this box. */ celebrating?: number; onpress: () => void } = $props();

	const W = 16;
	const H = 12;
	const D = 16;
	const t = new Tween(0, { duration: 500, easing: cubicOut });
	$effect(() => {
		void t.set(open ? 1 : 0);
	});

	const label = labelTexture([{ text: boxLabel(monthKey), size: 46, y: 64 }], '#f6ecd6');
	onDestroy(() => label.dispose());

	const pos = $derived<Vec3>([
		slot[0] + (OPEN_BOX_POS[0] - slot[0]) * t.current,
		slot[1] + (OPEN_BOX_POS[1] + H / 2 - slot[1]) * t.current + Math.sin(Math.PI * t.current) * 18,
		slot[2] + (OPEN_BOX_POS[2] - slot[2]) * t.current
	]);
	const opacity = $derived(hasItems ? 1 : 0.45);
	const lid = $derived(-t.current * 1.75);
</script>

<T.Group position={pos}>
	<T.Mesh castShadow receiveShadow onclick={onpress}>
		<T.BoxGeometry args={[W, H, D]} />
		<T.MeshStandardMaterial {color} roughness={0.85} transparent={!hasItems} {opacity} />
	</T.Mesh>
	<T.Mesh position={[0, 0, D / 2 + 0.05]} onclick={onpress}>
		<T.PlaneGeometry args={[13.5, 6.8]} />
		<T.MeshBasicMaterial map={label} transparent={!hasItems} {opacity} />
	</T.Mesh>
	<!-- lid, hinged at the back edge -->
	<T.Group position={[0, H / 2, -D / 2]} rotation.x={lid}>
		<T.Mesh position={[0, 0.6, D / 2]} castShadow onclick={onpress}>
			<T.BoxGeometry args={[W + 1, 1.2, D + 1]} />
			<T.MeshStandardMaterial {color} roughness={0.7} transparent={!hasItems} {opacity} />
		</T.Mesh>
	</T.Group>
</T.Group>
