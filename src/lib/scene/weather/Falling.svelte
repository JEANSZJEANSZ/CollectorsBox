<script lang="ts">
	import { T, useTask, useThrelte } from '@threlte/core';
	import { prefersReducedMotion } from 'svelte/motion';
	import * as THREE from 'three';
	import { useAmbience } from '../ambience.svelte.ts';
	import { FALLING, FRAGMENT, HEIGHT, VERTEX, WIDTH } from './falling';

	// One picture in one draw, just outside the glass: rain, snow, fog, petals or leaves.
	let { kind, strength, night }: { kind: keyof typeof FALLING; strength: number; /** 0 to 1 */ night: number } = $props();
	const ambience = useAmbience();
	const { invalidate } = useThrelte();
	const uniforms = {
		time: { value: 40 },
		strength: { value: 0 },
		night: { value: 0 },
		air: { value: new THREE.Color() },
		top: { value: new THREE.Color() },
		bottom: { value: new THREE.Color() }
	};
	const day = new THREE.Color('#ffffff');
	const dark = new THREE.Color('#8d9cc9');

	$effect(() => {
		const a = ambience.current;
		uniforms.strength.value = strength;
		uniforms.night.value = night;
		uniforms.air.value.copy(day).lerp(dark, night);
		uniforms.top.value.set(a.skyTop);
		uniforms.bottom.value.set(a.skyBottom);
		invalidate();
	});
	// With reduced motion it is a still picture.
	useTask((dt) => (uniforms.time.value += Math.min(dt, 0.1)), { running: () => !prefersReducedMotion.current });
</script>

<T.Mesh position={[-156, 52, 6]} rotation.y={Math.PI / 2} raycast={() => {}}>
	<T.PlaneGeometry args={[WIDTH, HEIGHT]} />
	<!-- svelte-ignore state_referenced_locally -->
	<T.ShaderMaterial args={[{ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: FALLING[kind], transparent: true, depthWrite: false }]} />
</T.Mesh>
