<script lang="ts">
	import { T } from '@threlte/core';
	import type * as THREE from 'three';
	import { useAmbience } from './ambience.svelte.ts';

	const ambience = useAmbience();
	const a = $derived(ambience.current);
	let sun: THREE.DirectionalLight | undefined = $state();
	$effect(() => {
		if (!sun) return;
		const c = sun.shadow.camera;
		c.left = -90;
		c.right = 90;
		c.top = 90;
		c.bottom = -90;
		c.near = 10;
		c.far = 400;
		c.updateProjectionMatrix();
	});
</script>

<T.AmbientLight color={a.ambientColor} intensity={a.ambientIntensity} />
<T.HemisphereLight color={a.hemiSky} groundColor={a.hemiGround} intensity={a.hemiIntensity} />
<T.DirectionalLight
	bind:ref={sun}
	color={a.sunColor}
	intensity={a.sunIntensity + ambience.lightning * 0.4}
	position={a.sunPos}
	castShadow
	shadow.mapSize={[1024, 1024]}
	shadow.bias={-0.0004}
	shadow.radius={4}
/>
<T.PointLight color="#ffb460" intensity={a.lampIntensity} distance={160} decay={1.6} position={[34, 30, -28]} />
