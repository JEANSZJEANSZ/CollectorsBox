<script lang="ts">
	import { T } from '@threlte/core';
	import { onDestroy } from 'svelte';
	import * as THREE from 'three';
	import { useAmbience } from '../ambience.svelte.ts';

	// Draped along the front edge of the upper shelf, in the gap above the lower row of boxes.
	const ambience = useAmbience();
	const HALF = 59;
	const SWAGS = 5;
	const PER_SWAG = 4;
	const Z = -74;
	const span = (HALF * 2) / SWAGS;
	const sag = (x: number) => {
		const u = (((x + HALF) % span) / span) * 2 - 1;
		return 48.6 - 4.2 * (1 - u * u);
	};

	const points = Array.from({ length: SWAGS * 8 + 1 }, (_, i) => {
		const x = -HALF + (i * span) / 8;
		return new THREE.Vector3(x, i % 8 === 0 ? 48.6 : sag(x), Z);
	});
	const wire = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), SWAGS * 10, 0.16, 4);
	const bulbGeometry = new THREE.IcosahedronGeometry(1, 1);
	const bulbMaterial = new THREE.MeshStandardMaterial({ color: '#ffe3a6', emissive: '#ffb347', roughness: 0.5 });
	const bulbs = new THREE.InstancedMesh(bulbGeometry, bulbMaterial, SWAGS * PER_SWAG);
	const m = new THREE.Matrix4();
	for (let i = 0; i < bulbs.count; i++) {
		const x = -HALF + ((i + 0.5) * span) / PER_SWAG;
		bulbs.setMatrixAt(i, m.makeTranslation(x, sag(x) - 0.9, Z));
	}
	$effect(() => {
		bulbMaterial.emissiveIntensity = 0.25 + ambience.current.lampGlow * 1.1;
	});
	onDestroy(() => {
		wire.dispose();
		bulbs.dispose();
		bulbGeometry.dispose();
		bulbMaterial.dispose();
	});
</script>

<T.Mesh geometry={wire} dispose={false}>
	<T.MeshStandardMaterial color="#5a4a38" roughness={0.9} />
</T.Mesh>
<T is={bulbs} dispose={false} />
