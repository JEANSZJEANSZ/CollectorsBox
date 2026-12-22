<script lang="ts">
	import { T } from '@threlte/core';
	import { Collider } from '@threlte/rapier';
	import { onDestroy } from 'svelte';
	import * as THREE from 'three';
	import { bake } from './lowpoly';

	const mug = bake([
		{ geo: new THREE.CylinderGeometry(6, 5.4, 0.7, 18), color: '#e9d9b8', at: [0, 0.35, 0] },
		{ geo: new THREE.CylinderGeometry(3.7, 3.2, 7, 16, 1, true), color: '#c9694a', at: [0, 4.2, 0] },
		{ geo: new THREE.CylinderGeometry(3.3, 3.2, 0.2, 16), color: '#7a4526', at: [0, 6.6, 0] },
		{ geo: new THREE.TorusGeometry(3.5, 0.32, 6, 18), color: '#f4e6c8', at: [0, 7.7, 0], rot: [Math.PI / 2, 0, 0] },
		{ geo: new THREE.TorusGeometry(2, 0.5, 6, 12, Math.PI), color: '#c9694a', at: [-3.4, 4.3, 0], rot: [0, 0, Math.PI / 2] }
	]);
	onDestroy(() => mug.dispose());
	const AT: [number, number, number] = [15, 0, -26];
</script>

<T.Mesh geometry={mug} dispose={false} position={AT} rotation.y={0.5} castShadow receiveShadow>
	<T.MeshStandardMaterial vertexColors roughness={0.55} side={THREE.DoubleSide} />
</T.Mesh>
<T.Group position={[AT[0], 4, AT[2]]}><Collider shape="cylinder" args={[4, 6]} /></T.Group>
