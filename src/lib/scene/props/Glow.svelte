<script lang="ts">
	import { T } from '@threlte/core';
	import { onDestroy } from 'svelte';
	import * as THREE from 'three';
	import type { Vec3 } from '#lib/shared/types';
	import { glowTexture } from './surfaces';

	// A warm halo that always faces the viewer. It fakes light in the air; it lights nothing.
	let { position, size, color, strength }: { position: Vec3; size: number; color: string; strength: number } = $props();
	const map = glowTexture();
	onDestroy(() => map.dispose());
</script>

<T.Sprite {position} scale={[size, size, 1]} raycast={() => {}}>
	<T.SpriteMaterial {map} {color} opacity={strength} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
</T.Sprite>
