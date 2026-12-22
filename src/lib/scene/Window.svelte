<script lang="ts">
	import { T, useThrelte } from '@threlte/core';
	import * as THREE from 'three';
	import { useAmbience } from './ambience.svelte.ts';

	const ambience = useAmbience();
	const { invalidate } = useThrelte();

	const FRAME = '#d9c4a0';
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
			vec2 p = vUv * vec2(46.0, 56.0); // centimetres, so circles stay round
			vec3 c = mix(bottom, top, smoothstep(0.0, 0.9, vUv.y));
			// low sun warming the horizon
			c = mix(c, glow, sun * exp(-distance(p, vec2(33.0, 8.0)) / 14.0));
			// one star at a random spot in some of the 5 cm cells
			vec2 cell = floor(p / 5.0);
			vec2 at = (cell + 0.2 + 0.6 * vec2(hash(cell), hash(cell + 7.0))) * 5.0;
			float size = 0.2 + 0.3 * hash(cell + 3.0);
			float star = step(0.45, hash(cell + 11.0)) * (1.0 - smoothstep(size * 0.4, size, distance(p, at)));
			// crescent moon
			vec2 m = p - vec2(34.0, 12.0);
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
		patch.strength.value = a.wallLight * 0.34;
		invalidate();
	});
</script>

<T.Mesh position={[-95, 70, -99.8]}>
	<T.BoxGeometry args={[50, 60, 0.8]} />
	<T.MeshStandardMaterial color={FRAME} />
</T.Mesh>
<T.Mesh position={[-95, 70, -99.3]}>
	<T.PlaneGeometry args={[46, 56]} />
	<T.ShaderMaterial uniforms={sky} vertexShader={VERTEX} fragmentShader={SKY} />
</T.Mesh>
<T.Mesh position={[-95, 70, -99.1]}>
	<T.BoxGeometry args={[2, 56, 0.8]} />
	<T.MeshStandardMaterial color={FRAME} />
</T.Mesh>
<T.Mesh position={[-95, 70, -99.1]}>
	<T.BoxGeometry args={[46, 2, 0.8]} />
	<T.MeshStandardMaterial color={FRAME} />
</T.Mesh>

<!-- soft window light on the wall above the shelf; slides across as the sun moves -->
<T.Mesh position={[-ambience.current.sunPos[0] * 0.12, 92, -99.7]}>
	<T.PlaneGeometry args={[62, 48]} />
	<T.ShaderMaterial
		uniforms={patch}
		vertexShader={VERTEX}
		fragmentShader={PATCH}
		transparent
		depthWrite={false}
		blending={THREE.AdditiveBlending}
	/>
</T.Mesh>
