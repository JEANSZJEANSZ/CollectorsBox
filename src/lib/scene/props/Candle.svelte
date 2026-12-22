<script lang="ts">
	import { T } from '@threlte/core';
	import { Collider } from '@threlte/rapier';
	import { onDestroy } from 'svelte';
	import * as THREE from 'three';
	import { useAmbience } from '../ambience.svelte.ts';
	import Glow from './Glow.svelte';
	import { bake } from './lowpoly';

	const ambience = useAmbience();
	const glow = $derived(ambience.current.lampGlow);
	const jar = bake([
		{ geo: new THREE.CylinderGeometry(3.5, 3.2, 0.6, 14), color: '#8a5f3c', at: [0, 0.3, 0] },
		{ geo: new THREE.CylinderGeometry(2.6, 2.6, 6, 14), color: '#f6e6c4', at: [0, 3.4, 0] },
		{ geo: new THREE.CylinderGeometry(0.15, 0.15, 1, 5), color: '#4a3222', at: [0, 6.8, 0] }
	]);
	onDestroy(() => jar.dispose());
	const AT: [number, number, number] = [-6, 0, -28];
</script>

<T.Group position={AT}>
	<T.Mesh geometry={jar} dispose={false} castShadow receiveShadow>
		<T.MeshStandardMaterial vertexColors roughness={0.7} emissive="#ff9a4a" emissiveIntensity={glow * 0.22} />
	</T.Mesh>
	<!-- lit from late afternoon until morning -->
	{#if glow > 0.3}
		<T.Mesh position={[0, 8.2, 0]} scale={[0.75, 1.5, 0.75]}>
			<T.SphereGeometry args={[1, 8, 8]} />
			<T.MeshBasicMaterial color="#ffe2a0" />
		</T.Mesh>
		<Glow position={[0, 8.4, 0.5]} size={30} color="#ff9e48" strength={glow * 0.75} />
	{/if}
</T.Group>
<T.Group position={[AT[0], 4, AT[2]]}><Collider shape="cylinder" args={[4, 3.5]} /></T.Group>
