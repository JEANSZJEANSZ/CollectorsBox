<script lang="ts">
	import { T } from '@threlte/core';
	import { onDestroy } from 'svelte';
	import type { ItemDTO } from '#lib/shared/types';
	import { buildItemGeometry, buildItemMaterials } from './itemAssets';

	let { item, yaw, pitch }: { item: ItemDTO; yaw: number; pitch: number } = $props();
	const geometry = buildItemGeometry(item);
	const assets = buildItemMaterials(item);
	const scale = 24 / (Math.max(item.widthMm, item.heightMm) / 10);
	onDestroy(() => {
		geometry.dispose();
		assets.dispose();
	});
</script>

<T.PerspectiveCamera makeDefault fov={40} position={[0, 0, 40]} />
<T.AmbientLight color="#fff1dc" intensity={1.4} />
<T.DirectionalLight color="#ffe2b8" intensity={1.6} position={[-20, 30, 40]} />
<T.Group rotation.y={yaw} rotation.x={pitch} scale={scale}>
	<T.Mesh {geometry} material={assets.materials} rotation.x={Math.PI / 2} />
</T.Group>
