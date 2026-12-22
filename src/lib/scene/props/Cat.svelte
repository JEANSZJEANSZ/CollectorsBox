<script lang="ts">
	import { T, useTask } from '@threlte/core';
	import { onDestroy } from 'svelte';
	import * as THREE from 'three';
	import { FLOOR_Y } from '../constants';
	import type { Vec3 } from '#lib/shared/types';
	import { bake, type Part } from './lowpoly';

	const FUR = '#e2a565';
	const DARK = '#c47f42';
	const LIGHT = '#f8ead2';
	const PINK = '#d99a86';

	const blob = (color: string, at: Vec3, scale: Vec3): Part => ({ geo: new THREE.IcosahedronGeometry(1, 2), color, at, scale });
	const ear = (x: number, tilt: number): Part[] => [
		{ geo: new THREE.ConeGeometry(2.5, 5, 4), color: DARK, at: [x, 11.2, 5], rot: [-0.1, Math.PI / 4, tilt], scale: [1, 1, 0.7] },
		{ geo: new THREE.ConeGeometry(1.4, 3.2, 4), color: PINK, at: [x, 10.9, 6], rot: [-0.1, Math.PI / 4, tilt], scale: [1, 1, 0.7] }
	];

	// Curled up: a round body and haunch, the head resting in front, the tail wrapped around to the chin.
	const body = bake([
		blob(FUR, [0, 4.6, 0], [11.5, 5.8, 8.6]),
		blob(FUR, [-6, 4.4, 2.6], [6.4, 5, 6.4]),
		// short stripes across the back
		...[-3.4, 0.2, 3.8].map(
			(x): Part => ({
				geo: new THREE.TorusGeometry(1, 0.09, 4, 8, 0.8).rotateZ(Math.PI / 2 - 0.4).rotateY(Math.PI / 2),
				color: DARK,
				at: [x, 4.7, -1.6],
				rot: [-0.25, 0, 0],
				scale: [7, 5.6 * Math.sqrt(1 - (x / 11.5) ** 2), 7.4]
			})
		)
	]);
	const rest = bake([
		blob(FUR, [9, 5.4, 5.6], [5.8, 5, 5]),
		...ear(5.8, 0.3),
		...ear(12.2, -0.3),
		blob(LIGHT, [9.4, 4, 9.6], [2.9, 1.9, 1.7]),
		{ geo: new THREE.IcosahedronGeometry(0.7, 0), color: '#a8604a', at: [9.5, 5.3, 11] },
		// closed eyes
		{ geo: new THREE.BoxGeometry(2, 0.5, 0.5), color: '#5a3a28', at: [6.6, 6.7, 9.9], rot: [0, -0.3, 0.2] },
		{ geo: new THREE.BoxGeometry(2, 0.5, 0.5), color: '#5a3a28', at: [12, 6.7, 9.7], rot: [0, 0.4, -0.2] },
		{ geo: new THREE.TorusGeometry(10.6, 1.7, 6, 16, 2.1).rotateX(Math.PI / 2), color: DARK, at: [-1.6, 1.7, 0.6], rot: [0, -1.25, 0], scale: [1.12, 1, 0.95] },
		blob(LIGHT, [2.6, 1.8, 11], [3, 2, 2])
	]);

	// Slow breathing, unless the viewer prefers less motion.
	const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	let breath = $state(1);
	let time = 0;
	if (!still)
		useTask((dt) => {
			time += dt;
			breath = 1 + Math.sin(time * 1.6) * 0.025;
		});
	onDestroy(() => {
		body.dispose();
		rest.dispose();
	});
</script>

<T.Group position={[-11, FLOOR_Y + 0.6, 49]} rotation.y={-0.2}>
	<T.Mesh geometry={body} dispose={false} scale.y={breath} castShadow receiveShadow>
		<T.MeshStandardMaterial vertexColors flatShading roughness={0.95} />
	</T.Mesh>
	<T.Mesh geometry={rest} dispose={false} castShadow receiveShadow>
		<T.MeshStandardMaterial vertexColors flatShading roughness={0.95} />
	</T.Mesh>
</T.Group>
