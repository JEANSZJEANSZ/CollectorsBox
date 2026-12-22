<script lang="ts">
	import { T } from '@threlte/core';
	import { WALLS, type Decor } from '#lib/shared/decor';
	import { FLOOR_Y } from './constants';

	let { decor }: { decor: Decor } = $props();
</script>

<T.Mesh position={[0, FLOOR_Y, 0]} rotation.x={-Math.PI / 2} receiveShadow>
	<T.PlaneGeometry args={[600, 400]} />
	<T.MeshStandardMaterial color="#a07e5c" roughness={0.9} />
</T.Mesh>
<T.Mesh position={[0, 50, -100]} receiveShadow>
	<T.PlaneGeometry args={[600, 260]} />
	<T.MeshStandardMaterial color={WALLS[decor.wall].color} roughness={1} />
</T.Mesh>
