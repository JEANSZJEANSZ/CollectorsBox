<script lang="ts">
	import { T } from '@threlte/core';
	import { onDestroy } from 'svelte';
	import * as THREE from 'three';
	import { canvasTexture } from './lowpoly';

	// Flat felt with a stitched edge. Thinner than a card's collider gap, so keepsakes lie on top of it.
	const W = 74;
	const D = 42;
	const map = canvasTexture(1024, Math.round((1024 * D) / W), (g) => {
		const { width: w, height: h } = g.canvas;
		g.beginPath();
		g.roundRect(2, 2, w - 4, h - 4, 44);
		g.clip();
		g.fillStyle = '#7f8d6c';
		g.fillRect(0, 0, w, h);
		for (let i = 0; i < 9000; i++) {
			g.fillStyle = i % 2 ? 'rgba(255, 250, 225, 0.07)' : 'rgba(40, 45, 25, 0.07)';
			g.fillRect((i * 7919) % w, (i * 104729) % h, 5, 2);
		}
		g.strokeStyle = '#e9dcb8';
		g.lineWidth = 5;
		g.lineCap = 'round';
		g.setLineDash([17, 15]);
		g.beginPath();
		g.roundRect(24, 24, w - 48, h - 48, 28);
		g.stroke();
	});
	onDestroy(() => map.dispose());
</script>

<T.Mesh position={[5, 0.04, 9]} rotation.x={-Math.PI / 2} receiveShadow>
	<T.PlaneGeometry args={[W, D]} />
	<T.MeshStandardMaterial {map} transparent alphaTest={0.5} roughness={1} side={THREE.FrontSide} />
</T.Mesh>
