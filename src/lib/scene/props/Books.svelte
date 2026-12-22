<script lang="ts">
	import { T } from '@threlte/core';
	import { onDestroy } from 'svelte';
	import * as THREE from 'three';
	import { FLOOR_Y } from '../constants';
	import { bake, type Part } from './lowpoly';

	// width, thickness, depth, turn, cover
	const STACK: [number, number, number, number, string][] = [
		[21, 4.2, 15, 0.1, '#5f7a63'],
		[19, 3.4, 14, -0.12, '#d9905f'],
		[17, 4.6, 12.5, 0.28, '#7d6a94'],
		[14, 3, 11, -0.05, '#e3bd62']
	];
	const parts: Part[] = [];
	let y = 0;
	for (const [w, h, d, turn, color] of STACK) {
		const rot: [number, number, number] = [0, turn, 0];
		parts.push(
			{ geo: new THREE.BoxGeometry(w - 1, h - 1, d - 0.6), color: '#f4ead2', at: [0, y + h / 2, 0], rot },
			{ geo: new THREE.BoxGeometry(w, 0.6, d), color, at: [0, y + 0.3, 0], rot },
			{ geo: new THREE.BoxGeometry(w, 0.6, d), color, at: [0, y + h - 0.3, 0], rot },
			// spine, facing the room
			{ geo: new THREE.BoxGeometry(w, h, 0.8).translate(0, 0, d / 2), color, at: [0, y + h / 2, 0], rot }
		);
		y += h;
	}
	const stack = bake(parts);
	onDestroy(() => stack.dispose());
</script>

<T.Mesh geometry={stack} dispose={false} position={[-54, FLOOR_Y, 46]} castShadow receiveShadow>
	<T.MeshStandardMaterial vertexColors roughness={0.9} />
</T.Mesh>
