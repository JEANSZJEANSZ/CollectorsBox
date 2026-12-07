<script lang="ts">
	import { T, useTask, useThrelte } from '@threlte/core';
	import { onMount } from 'svelte';
	import * as THREE from 'three';
	import { useInteraction } from './interaction';

	const { size } = useThrelte();
	const interaction = useInteraction();
	const FOV = 42;
	const TARGET = new THREE.Vector3(0, 18, -14);
	const ELEVATION = THREE.MathUtils.degToRad(48);
	const MAX_YAW = THREE.MathUtils.degToRad(6);
	const MAX_PITCH = THREE.MathUtils.degToRad(3);

	let cam: THREE.PerspectiveCamera | undefined = $state();
	let yaw = 0;
	let pitch = 0;
	let yawTarget = 0;
	let pitchTarget = 0;

	onMount(() => {
		let drag: { x: number; y: number } | null = null;
		const ondown = (e: PointerEvent) => {
			drag = (e.target as HTMLElement)?.tagName === 'CANVAS' ? { x: e.clientX, y: e.clientY } : null;
		};
		const onmove = (e: PointerEvent) => {
			if (!drag || interaction.pressed || interaction.drag) return;
			yawTarget = THREE.MathUtils.clamp(-(e.clientX - drag.x) * 0.0006, -MAX_YAW, MAX_YAW);
			pitchTarget = THREE.MathUtils.clamp((e.clientY - drag.y) * 0.0004, -MAX_PITCH, MAX_PITCH);
		};
		const onup = () => {
			drag = null;
			yawTarget = 0;
			pitchTarget = 0;
		};
		const onorient = (e: DeviceOrientationEvent) => {
			if (drag || e.gamma == null || e.beta == null) return;
			yawTarget = THREE.MathUtils.clamp(e.gamma * 0.002, -MAX_YAW, MAX_YAW);
			pitchTarget = THREE.MathUtils.clamp((e.beta - 50) * 0.0015, -MAX_PITCH, MAX_PITCH);
		};
		window.addEventListener('pointerdown', ondown);
		window.addEventListener('pointermove', onmove);
		window.addEventListener('pointerup', onup);
		window.addEventListener('pointercancel', onup);
		window.addEventListener('deviceorientation', onorient);
		return () => {
			window.removeEventListener('pointerdown', ondown);
			window.removeEventListener('pointermove', onmove);
			window.removeEventListener('pointerup', onup);
			window.removeEventListener('pointercancel', onup);
			window.removeEventListener('deviceorientation', onorient);
		};
	});

	useTask((dt) => {
		if (!cam) return;
		const k = 1 - Math.exp(-dt * 6);
		yaw += (yawTarget - yaw) * k;
		pitch += (pitchTarget - pitch) * k;
		const { width, height } = size.current;
		const aspect = width / Math.max(1, height);
		const tanV = Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
		// Fit the whole desk across and the shelf-to-floor height down.
		const dist = Math.max(66 / (tanV * aspect), 80 / tanV);
		const el = ELEVATION + pitch;
		cam.position.set(
			TARGET.x + dist * Math.cos(el) * Math.sin(yaw),
			TARGET.y + dist * Math.sin(el),
			TARGET.z + dist * Math.cos(el) * Math.cos(yaw)
		);
		cam.aspect = aspect;
		cam.lookAt(TARGET);
		cam.updateProjectionMatrix();
	});
</script>

<T.PerspectiveCamera bind:ref={cam} makeDefault fov={FOV} near={5} far={900} position={[0, 150, 150]} />
