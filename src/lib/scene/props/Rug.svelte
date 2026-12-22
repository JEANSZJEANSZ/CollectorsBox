<script lang="ts">
	import { T } from '@threlte/core';
	import { onDestroy } from 'svelte';
	import { FLOOR_Y } from '../constants';
	import { canvasTexture } from './lowpoly';

	// Rings from the outside in: radius (0 to 1) and colour.
	const RINGS: [number, string][] = [
		[1, '#c8775a'],
		[0.9, '#f1e3c8'],
		[0.8, '#dba06f'],
		[0.55, '#f1e3c8'],
		[0.47, '#c8775a'],
		[0.2, '#dba06f']
	];
	const texture = canvasTexture(256, 256, (g) => {
		for (const [r, color] of RINGS) {
			g.fillStyle = color;
			g.beginPath();
			g.arc(128, 128, 128 * r, 0, Math.PI * 2);
			g.fill();
		}
	});
	onDestroy(() => texture.dispose());
</script>

<T.Mesh position={[-9, FLOOR_Y + 0.6, 51]} rotation.x={-Math.PI / 2} scale={[38, 22, 1]} receiveShadow>
	<T.CircleGeometry args={[1, 40]} />
	<T.MeshStandardMaterial map={texture} roughness={1} />
</T.Mesh>
