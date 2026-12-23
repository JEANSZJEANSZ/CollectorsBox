<script lang="ts">
	import { T, useTask, useThrelte } from '@threlte/core';
	import { prefersReducedMotion } from 'svelte/motion';
	import * as THREE from 'three';

	let { strength }: { strength: number } = $props();
	const { invalidate, size, dpr } = useThrelte();

	/** Most stay out in the garden; the last few wander about the room. */
	const OUTSIDE = 16;
	const INSIDE = 5;

	const seeds = new Float32Array((OUTSIDE + INSIDE) * 4);
	for (let i = 0; i < OUTSIDE + INSIDE; i++) {
		// Spread evenly, then shaken a little: they never bunch up on one side.
		const even = (n: number) => (i * n + 0.17) % 1;
		seeds.set([even(0.618), even(0.755), even(0.57), i < OUTSIDE ? 0 : 1], i * 4);
	}
	const uniforms = { time: { value: 20 }, strength: { value: 0 }, scale: { value: 1 } };

	const VERTEX = `
		attribute vec4 seed;
		uniform float time, scale;
		varying float vGlow;
		void main() {
			vec3 s = seed.xyz * 6.2832;
			float t = time * (0.1 + 0.08 * seed.z);
			vec3 wander = vec3(sin(t * 1.3 + s.y), sin(t * 1.9 + s.z), sin(t + s.x));
			vec3 garden = vec3(-157.0, 5.0 + 125.0 * seed.y, -74.0 + 160.0 * seed.x) + wander * vec3(2.0, 12.0, 16.0);
			vec3 room = vec3(-92.0 + 70.0 * seed.x, 30.0 + 80.0 * seed.y, 0.0 + 90.0 * seed.z) + wander * vec3(34.0, 20.0, 32.0);
			vec4 view = viewMatrix * vec4(mix(garden, room, seed.w), 1.0);
			gl_Position = projectionMatrix * view;
			// Each lights up slowly, stays a while and fades again.
			vGlow = smoothstep(-0.35, 0.75, sin(time * (0.55 + 0.35 * seed.y) + s.x * 3.0));
			// Never tiny on a phone, never a lantern from the desk.
			gl_PointSize = clamp(17.0 * scale * projectionMatrix[1][1] / -view.z, 9.0, max(0.1 * scale, 9.0));
		}`;
	const FRAGMENT = `
		uniform float strength;
		varying float vGlow;
		void main() {
			float d = length(gl_PointCoord - 0.5) * 2.0;
			float body = 1.0 - smoothstep(0.1, 0.24, d);
			float halo = pow(max(1.0 - d, 0.0), 2.4) * 0.62;
			vec3 c = mix(vec3(0.72, 0.95, 0.2), vec3(1.0, 1.0, 0.72), body);
			gl_FragColor = vec4(c * max(body, halo) * (0.12 + 0.88 * vGlow) * strength, 1.0);
			#include <colorspace_fragment>
		}`;

	$effect(() => {
		uniforms.strength.value = strength;
		uniforms.scale.value = ($size.height * $dpr) / 2;
		invalidate();
	});
	useTask((dt) => (uniforms.time.value += Math.min(dt, 0.1)), { running: () => !prefersReducedMotion.current });
</script>

<!-- The shader moves them, so the graphics card can't know where they are: never skip the draw. -->
<T.Points frustumCulled={false} raycast={() => {}}>
	<T.BufferGeometry>
		<T.BufferAttribute attach={({ parent, ref }) => ((parent as THREE.BufferGeometry).setAttribute('position', ref), undefined)} args={[new Float32Array((OUTSIDE + INSIDE) * 3), 3]} />
		<T.BufferAttribute attach={({ parent, ref }) => ((parent as THREE.BufferGeometry).setAttribute('seed', ref), undefined)} args={[seeds, 4]} />
	</T.BufferGeometry>
	<T.ShaderMaterial args={[{ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }]} />
</T.Points>
