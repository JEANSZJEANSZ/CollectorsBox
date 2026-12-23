<script lang="ts">
	import { T, useTask, useThrelte } from '@threlte/core';
	import { prefersReducedMotion } from 'svelte/motion';
	import * as THREE from 'three';
	import { useAmbience } from './ambience.svelte.ts';

	// The sky just behind the tall window. A small shader, so a change of light only updates uniforms.
	const ambience = useAmbience();
	const { invalidate } = useThrelte();
	const W = 190;
	const H = 230;
	const uniforms = {
		top: { value: new THREE.Color() },
		bottom: { value: new THREE.Color() },
		glow: { value: new THREE.Color() },
		stars: { value: 0 },
		sun: { value: 0 },
		clouds: { value: 0 },
		lightning: { value: 0 },
		time: { value: 0 }
	};
	const VERTEX = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
	const FRAGMENT = `
		varying vec2 vUv;
		uniform vec3 top, bottom, glow;
		uniform float stars, sun, clouds, lightning, time;
		float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
		float noise(vec2 p) {
			vec2 i = floor(p), f = fract(p);
			f = f * f * (3.0 - 2.0 * f);
			return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
		}
		// Puffs in three sizes; the small ones drift a little faster, so the shapes slowly change.
		float puffs(vec2 p) {
			return noise(p / 46.0) * 0.55 + noise(p / 21.0 + vec2(time * 0.012, 3.0)) * 0.3 + noise(p / 9.0 + vec2(time * 0.03, 8.0)) * 0.15;
		}
		void main() {
			vec2 p = vUv * vec2(${W}.0, ${H}.0); // centimetres, so circles stay round
			vec3 c = mix(bottom, top, smoothstep(0.12, 0.85, vUv.y));
			// low sun warming the horizon
			c = mix(c, glow, sun * exp(-distance(p, vec2(110.0, 75.0)) / 55.0));
			// one star at a random spot in some of the 16 cm cells
			vec2 cell = floor(p / 16.0);
			vec2 at = (cell + 0.2 + 0.6 * vec2(hash(cell), hash(cell + 7.0))) * 16.0;
			float size = 0.7 + 0.8 * hash(cell + 3.0);
			float star = step(0.4, hash(cell + 11.0)) * (1.0 - smoothstep(size * 0.4, size, distance(p, at)));
			// crescent moon
			vec2 m = p - vec2(120.0, 158.0);
			float moon = (1.0 - smoothstep(11.0, 11.8, length(m))) * smoothstep(10.2, 11.0, length(m - vec2(-5.2, 3.4)));
			float halo = 0.2 * exp(-length(m) / 16.0);
			c += vec3(1.0, 0.95, 0.82) * stars * max(star * 0.9, max(moon, halo));
			if (clouds > 0.0) {
				vec2 at = vec2(p.x + time * 1.6, p.y * 1.7);
				float n = puffs(at);
				float edge = mix(0.78, 0.2, clouds);
				float cover = smoothstep(edge, edge + 0.2, n) * min(clouds * 3.0, 1.0);
				// Lit from above: a puff is darker where there is more cloud over it.
				float under = smoothstep(-0.12, 0.2, puffs(at + vec2(4.0, 13.0)) - n + 0.04);
				vec3 lit = min(bottom * 1.35 + 0.015, 1.0);
				c = mix(c, mix(lit, mix(top, bottom, 0.35), under * 0.85), cover * 0.92);
				// Lightning swells inside the clouds, brightest low on one side.
				c += vec3(0.62, 0.66, 0.95) * lightning * 0.3 * (0.35 + n) * exp(-distance(p, vec2(120.0, 95.0)) / 90.0);
			}
			gl_FragColor = vec4(min(c, 1.0), 1.0);
			#include <colorspace_fragment>
		}`;

	$effect(() => {
		const a = ambience.current;
		uniforms.top.value.set(a.skyTop);
		uniforms.bottom.value.set(a.skyBottom);
		uniforms.glow.value.set(a.sunColor);
		uniforms.stars.value = a.stars;
		uniforms.sun.value = a.wallLight * (1 - a.stars);
		uniforms.clouds.value = a.clouds;
		invalidate();
	});
	$effect(() => {
		uniforms.lightning.value = ambience.lightning;
		invalidate();
	});
	// Clouds drift, unless the viewer prefers less motion. A clear sky stands still and costs nothing.
	useTask((dt) => (uniforms.time.value += Math.min(dt, 0.1)), { running: () => ambience.current.clouds > 0 && !prefersReducedMotion.current });
</script>

<T.Mesh position={[-162, 52, 6]} rotation.y={Math.PI / 2} raycast={() => {}}>
	<T.PlaneGeometry args={[W, H]} />
	<T.ShaderMaterial {uniforms} vertexShader={VERTEX} fragmentShader={FRAGMENT} />
</T.Mesh>
