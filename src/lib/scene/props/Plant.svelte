<script lang="ts">
	import { T } from '@threlte/core';
	import * as THREE from 'three';
	import type { Decor } from '#lib/shared/decor';
	import type { Vec3 } from '#lib/shared/types';
	import { bake, type Part } from './lowpoly';

	let { kind }: { kind: Exclude<Decor['plant'], 'none'> } = $props();

	const POT: Record<typeof kind, string> = { leafy: '#c8704d', cactus: '#e6d3ae', tulips: '#8fa9b5' };

	const ball = (color: string, at: Vec3, r: number): Part => ({ geo: new THREE.IcosahedronGeometry(r, 0), color, at });
	const PLANTS: Record<typeof kind, () => Part[]> = {
		leafy: () => [
			ball('#6f9a5a', [0, 13, 0], 5),
			ball('#6f9a5a', [-3.5, 10, 1.5], 3.6),
			ball('#6f9a5a', [3.2, 11, -1], 3.8),
			ball('#6f9a5a', [0.5, 17, 1], 3.2)
		],
		cactus: () => [
			{ geo: new THREE.CapsuleGeometry(3.2, 10, 3, 8), color: '#5f8a66', at: [0, 14, 0] },
			{ geo: new THREE.CapsuleGeometry(1.5, 3, 2, 7), color: '#6d9a72', at: [-4.2, 14, 0], rot: [0, 0, 1.3] },
			{ geo: new THREE.CapsuleGeometry(1.5, 3.4, 2, 7), color: '#6d9a72', at: [-5.8, 16.6, 0] },
			{ geo: new THREE.CapsuleGeometry(1.4, 2.6, 2, 7), color: '#6d9a72', at: [4, 11.6, 0.6], rot: [0, 0, -1.3] },
			{ geo: new THREE.CapsuleGeometry(1.4, 2.4, 2, 7), color: '#6d9a72', at: [5.3, 13.6, 0.6] },
			ball('#e58fa0', [0.6, 22.6, 0.8], 1.9)
		],
		tulips: () =>
			(
				[
					[0, 20, 0, '#e07a68'],
					[-3.6, 17, 1.6, '#f0c26a'],
					[3.6, 17.6, 0.6, '#e9a0ae'],
					[0.8, 15.4, 3.4, '#e07a68'],
					[-1.6, 18, -2.6, '#e9a0ae']
				] as const
			).flatMap(([x, y, z, color]): Part[] => [
				{ geo: new THREE.CylinderGeometry(0.35, 0.35, y - 7, 5), color: '#6f9a5a', at: [x * 0.7, 7 + (y - 7) / 2, z * 0.7], rot: [z * 0.03, 0, -x * 0.03] },
				{ geo: new THREE.ConeGeometry(0.9, 7, 4), color: '#7fa866', at: [x * 0.9 + 1, 10.5, z * 0.9], rot: [z * 0.08, 0.5, -x * 0.09 - 0.15] },
				{ geo: new THREE.CylinderGeometry(1.5, 1.2, 3.4, 6), color, at: [x, y, z] },
				{ geo: new THREE.IcosahedronGeometry(1.35, 0), color, at: [x, y - 1.6, z] }
			])
	};
	const foliage = $derived(bake(PLANTS[kind]()));
	$effect(() => {
		const g = foliage;
		return () => g.dispose();
	});
</script>

<T.Mesh position={[0, 4, 0]} castShadow>
	<T.CylinderGeometry args={[5, 4, 8, 10]} />
	<T.MeshStandardMaterial color={POT[kind]} roughness={0.8} />
</T.Mesh>
<T.Mesh geometry={foliage} dispose={false} castShadow>
	<T.MeshStandardMaterial vertexColors flatShading />
</T.Mesh>
