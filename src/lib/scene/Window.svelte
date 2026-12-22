<script lang="ts">
	import { T, useThrelte } from '@threlte/core';
	import { onDestroy } from 'svelte';
	import * as THREE from 'three';
	import { useAmbience } from './ambience.svelte.ts';

	const ambience = useAmbience();
	const { invalidate } = useThrelte();

	// Above the shelf, between the picture and the clock, where a phone can see it.
	const AT: [number, number, number] = [3, 89, -100];
	const W = 40;
	const H = 42;
	const FRAME = '#f7ecd6';

	/** One gathered curtain: a sheet with folds, tied in a little below the middle. */
	const curtain = new THREE.PlaneGeometry(13, H + 9, 26, 12);
	{
		const p = curtain.getAttribute('position');
		for (let i = 0; i < p.count; i++) {
			const x = p.getX(i);
			const v = p.getY(i) / (H + 9) + 0.5;
			const tie = 1 - 0.42 * Math.exp(-(((v - 0.34) / 0.16) ** 2));
			p.setX(i, 6.5 + (x - 6.5) * tie); // gathers toward the outside
			p.setZ(i, Math.sin(x * 2.1) * 1.1 * tie);
		}
		curtain.computeVertexNormals();
	}
	onDestroy(() => curtain.dispose());
	const VERTEX = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

	// The sky and the light patch are small shaders, so a change of light only updates uniforms.
	const sky = {
		top: { value: new THREE.Color() },
		bottom: { value: new THREE.Color() },
		glow: { value: new THREE.Color() },
		stars: { value: 0 },
		sun: { value: 0 }
	};
	const SKY = `
		varying vec2 vUv;
		uniform vec3 top, bottom, glow;
		uniform float stars, sun;
		float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
		void main() {
			vec2 p = vUv * vec2(40.0, 42.0); // centimetres, so circles stay round
			vec3 c = mix(bottom, top, smoothstep(0.0, 0.9, vUv.y));
			// low sun warming the horizon
			c = mix(c, glow, sun * exp(-distance(p, vec2(29.0, 7.0)) / 14.0));
			// one star at a random spot in some of the 5 cm cells
			vec2 cell = floor(p / 5.0);
			vec2 at = (cell + 0.2 + 0.6 * vec2(hash(cell), hash(cell + 7.0))) * 5.0;
			float size = 0.2 + 0.3 * hash(cell + 3.0);
			float star = step(0.45, hash(cell + 11.0)) * (1.0 - smoothstep(size * 0.4, size, distance(p, at)));
			// crescent moon
			vec2 m = p - vec2(29.0, 13.0);
			float moon = (1.0 - smoothstep(3.6, 3.9, length(m))) * smoothstep(3.3, 3.6, length(m - vec2(-1.7, 1.1)));
			float halo = 0.18 * exp(-length(m) / 5.0);
			c += vec3(1.0, 0.95, 0.82) * stars * max(star * 0.9, max(moon, halo));
			gl_FragColor = vec4(min(c, 1.0), 1.0);
			#include <colorspace_fragment>
		}`;

	const patch = { tint: { value: new THREE.Color() }, strength: { value: 0 } };
	const PATCH = `
		varying vec2 vUv;
		uniform vec3 tint;
		uniform float strength;
		float band(float x) { // two panes with a soft bar between them
			float edge = smoothstep(0.02, 0.14, x) * (1.0 - smoothstep(0.86, 0.98, x));
			return edge * (1.0 - 0.75 * (1.0 - smoothstep(0.01, 0.05, abs(x - 0.5))));
		}
		void main() {
			float x = (vUv.x - 0.22 * vUv.y) / 0.78; // leaning, as light through a window falls
			gl_FragColor = vec4(tint, strength * band(x) * band(vUv.y));
			#include <colorspace_fragment>
		}`;

	$effect(() => {
		const a = ambience.current;
		sky.top.value.set(a.skyTop);
		sky.bottom.value.set(a.skyBottom);
		sky.glow.value.set(a.sunColor);
		sky.stars.value = a.stars;
		sky.sun.value = a.wallLight * (1 - a.stars);
		patch.tint.value.set(a.sunColor);
		patch.strength.value = a.wallLight * 0.3;
		invalidate();
	});
</script>

<T.Group position={AT}>
	<T.Mesh position={[0, 0, 0.2]}>
		<T.BoxGeometry args={[W + 5, H + 5, 0.8]} />
		<T.MeshStandardMaterial color={FRAME} />
	</T.Mesh>
	<T.Mesh position={[0, 0, 0.7]}>
		<T.PlaneGeometry args={[W, H]} />
		<T.ShaderMaterial uniforms={sky} vertexShader={VERTEX} fragmentShader={SKY} />
	</T.Mesh>
	<T.Mesh position={[0, 0, 0.9]}>
		<T.BoxGeometry args={[1.6, H, 0.8]} />
		<T.MeshStandardMaterial color={FRAME} />
	</T.Mesh>
	<T.Mesh position={[0, 0, 0.9]}>
		<T.BoxGeometry args={[W, 1.6, 0.8]} />
		<T.MeshStandardMaterial color={FRAME} />
	</T.Mesh>
	<T.Mesh position={[0, -H / 2 - 3, 2.5]} castShadow receiveShadow>
		<T.BoxGeometry args={[W + 9, 1.8, 6]} />
		<T.MeshStandardMaterial color={FRAME} />
	</T.Mesh>
	<!-- curtains -->
	<T.Mesh position={[0, H / 2 + 4, 4]} rotation.z={Math.PI / 2}>
		<T.CylinderGeometry args={[0.7, 0.7, W + 24, 8]} />
		<T.MeshStandardMaterial color="#8a5f3c" roughness={0.6} />
	</T.Mesh>
	{#each [-1, 1] as side}
		<T.Mesh geometry={curtain} dispose={false} position={[side * (W / 2 + 3), 0, 3.6]} scale={[side, 1, 1]} castShadow receiveShadow>
			<T.MeshStandardMaterial color="#e2a98a" side={2} roughness={1} />
		</T.Mesh>
	{/each}
</T.Group>

<!-- soft window light on the desk; slides across as the sun moves -->
<T.Mesh position={[-ambience.current.sunPos[0] * 0.12, 0.09, 4]} rotation.x={-Math.PI / 2}>
	<T.PlaneGeometry args={[62, 50]} />
	<T.ShaderMaterial
		uniforms={patch}
		vertexShader={VERTEX}
		fragmentShader={PATCH}
		transparent
		depthWrite={false}
		blending={THREE.AdditiveBlending}
	/>
</T.Mesh>
