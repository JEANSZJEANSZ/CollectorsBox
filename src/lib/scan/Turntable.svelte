<script lang="ts">
	import { T, useTask, useThrelte } from '@threlte/core';
	import { onDestroy } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import * as THREE from 'three';

	let {
		object,
		at,
		plate,
		tall,
		mug = 0,
		yaw,
		pitch
	}: {
		object: THREE.Object3D;
		/** The spot in the object's own units that stands in the middle of the plate. */
		at: [x: number, y: number, z: number];
		/** Radius of the plate, and the height of what stands on it, in the same units. */
		plate: number;
		tall: number;
		/** Height of an ordinary mug in those units, to compare with. 0 leaves it out. */
		mug?: number;
		yaw: number;
		pitch: number;
	} = $props();
	const { size, invalidate } = useThrelte();

	// Everything is shown about 1 large, whatever the units: metres, millimetres or nothing in particular.
	const goal = $derived(1 / Math.max(plate, tall / 2, 1e-9));
	let scale = $state(0);
	let wide = $state(0);
	let high = $state(0);
	let cam: THREE.PerspectiveCamera | undefined = $state();
	const middle = new THREE.Vector3();

	useTask((dt) => {
		// Glides, so moving a slider doesn't make the view jump.
		const k = scale === 0 || prefersReducedMotion.current ? 1 : 1 - Math.exp(-dt * 9);
		scale += (goal - scale) * k;
		wide += (plate * goal - wide) * k;
		high += (tall * goal - high) * k;
		if (!cam) return;
		const aspect = size.current.width / Math.max(1, size.current.height);
		const tan = Math.tan((cam.fov * Math.PI) / 360);
		const side = wide * 1.12 + (mug ? mug * scale * 0.8 : 0);
		// Far enough for the plate across and the thing upright, seen from a little above.
		const far = Math.max(side / (tan * Math.min(1, aspect)), (high * 0.62 + wide * 0.5) / tan) + wide * 0.6;
		middle.set(0, high * 0.45, 0);
		cam.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(far).add(middle);
		cam.lookAt(middle);
		cam.near = far / 50;
		cam.far = far * 10;
		cam.aspect = aspect;
		cam.updateProjectionMatrix();
		invalidate();
	});

	// A linen-coloured plate with a stitched rim.
	const rim = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 97 }, (_, i) => new THREE.Vector3(Math.cos((i / 96) * Math.PI * 2), 0, Math.sin((i / 96) * Math.PI * 2))));
	const stitches = new THREE.Line(rim, new THREE.LineDashedMaterial({ color: '#a3552f', dashSize: 0.05, gapSize: 0.035 }));
	stitches.computeLineDistances();
	onDestroy(() => {
		rim.dispose();
		stitches.material.dispose();
	});
</script>

<T.PerspectiveCamera bind:ref={cam} makeDefault fov={32} />
<T.Group {scale}>
	<T.Group position={[-at[0], -at[1], -at[2]]}><T is={object} dispose={false} /></T.Group>
	{#if mug}
		<!-- 9 cm of mug on the camera's right, wherever it looks from -->
		<T.Group rotation.y={yaw}>
			<T.Group position={[plate * 1.12 + mug * 0.45, mug / 2, 0]} scale={mug}>
				<T.Mesh><T.CylinderGeometry args={[0.42, 0.38, 1, 32]} /><T.MeshBasicMaterial color="#e9d6b8" /></T.Mesh>
				<T.Mesh position.y={0.505} rotation.x={-Math.PI / 2}><T.CircleGeometry args={[0.38, 32]} /><T.MeshBasicMaterial color="#8a5a34" /></T.Mesh>
				<T.Mesh position.x={0.44}><T.TorusGeometry args={[0.24, 0.05, 10, 24]} /><T.MeshBasicMaterial color="#d8c19c" /></T.Mesh>
			</T.Group>
		</T.Group>
	{/if}
</T.Group>
<T.Mesh position.y={-0.032} scale={[wide, 1, wide]}>
	<T.CylinderGeometry args={[1, 0.96, 0.06, 72]} />
	<T.MeshBasicMaterial color="#c9a878" />
</T.Mesh>
<T.Mesh position.y={-0.0015} rotation.x={-Math.PI / 2} scale={wide}>
	<T.CircleGeometry args={[1, 72]} />
	<T.MeshBasicMaterial color="#e2cba4" />
</T.Mesh>
<T is={stitches} position.y={0.002} scale={wide * 0.95} dispose={false} />
