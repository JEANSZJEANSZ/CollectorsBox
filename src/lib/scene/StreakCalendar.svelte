<script lang="ts">
	import { T } from '@threlte/core';
	import { Collider } from '@threlte/rapier';
	import { Tween } from 'svelte/motion';
	import { onDestroy, untrack } from 'svelte';
	import * as THREE from 'three';

	let { streak, onpress }: { streak: number; onpress: () => void } = $props();

	const c = document.createElement('canvas');
	c.width = 256;
	c.height = 256;
	const texture = new THREE.CanvasTexture(c);
	texture.colorSpace = THREE.SRGBColorSpace;
	function draw(n: number) {
		const g = c.getContext('2d')!;
		g.fillStyle = '#fbf4e4';
		g.fillRect(0, 0, 256, 256);
		g.fillStyle = '#d96b4a';
		g.fillRect(0, 0, 256, 54);
		g.fillStyle = '#fbf4e4';
		g.beginPath();
		g.arc(60, 27, 7, 0, 7);
		g.arc(196, 27, 7, 0, 7);
		g.fill();
		g.textAlign = 'center';
		g.fillStyle = '#3a2a20';
		g.font = '700 120px ui-rounded, "Segoe UI", system-ui, sans-serif';
		g.fillText(String(n), 128, 168);
		g.font = '600 26px ui-rounded, "Segoe UI", system-ui, sans-serif';
		g.fillText(n === 0 ? 'Snap something today' : 'day streak', 128, 222);
		texture.needsUpdate = true;
	}

	let shown = untrack(() => streak);
	draw(shown);
	const flip = new Tween(1, { duration: 150 });
	$effect(() => {
		const next = streak;
		if (next === shown) return;
		void flip.set(0).then(() => {
			shown = next;
			draw(next);
			return flip.set(1);
		});
	});
	onDestroy(() => texture.dispose());
</script>

<T.Group position={[-50, 0, 26]} onclick={onpress}>
	<T.Mesh position={[0, 1, 0]} castShadow>
		<T.BoxGeometry args={[14, 2, 6]} />
		<T.MeshStandardMaterial color="#7b5b43" />
	</T.Mesh>
	<T.Group position={[0, 2, 0]} rotation.x={-0.22}>
		<T.Mesh position={[0, 6.5, 0]} castShadow scale.y={Math.max(0.02, flip.current)}>
			<T.BoxGeometry args={[12, 13, 0.8]} />
			<T.MeshStandardMaterial map={texture} roughness={0.9} />
		</T.Mesh>
	</T.Group>
</T.Group>
<T.Group position={[-50, 7, 26]}><Collider shape="cuboid" args={[7, 7, 3]} /></T.Group>
