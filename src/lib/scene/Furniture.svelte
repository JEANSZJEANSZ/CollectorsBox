<script lang="ts">
	import { T } from '@threlte/core';
	import { Collider } from '@threlte/rapier';
	import type { Decor } from '#lib/shared/decor';
	import { PIECES, PIECE_IDS, places } from '#lib/shared/pieces';
	import { DESK_D, DESK_W, WALL_H } from './constants';

	// What keepsakes bump into. The furniture itself is drawn by the baked room.
	let { decor }: { decor: Decor } = $props();
	const now = $derived(places(decor));
</script>

<!-- The room's own light is stored, so only moving things cast shadows; this sheet catches them. -->
<T.Mesh position={[0, 0.14, 0]} rotation.x={-Math.PI / 2} receiveShadow raycast={() => {}}>
	<T.PlaneGeometry args={[DESK_W - 2, DESK_D - 2]} />
	<T.ShadowMaterial color="#2a1408" opacity={0.34} depthWrite={false} />
</T.Mesh>

<!-- thicker than it looks, so anything that sinks in is pushed back up, never out of the bottom -->
<T.Group position={[0, -20, 0]}><Collider shape="cuboid" args={[DESK_W / 2, 20, DESK_D / 2]} friction={0.7} restitution={0.05} /></T.Group>
<!-- invisible walls -->
<T.Group position={[0, WALL_H / 2, -DESK_D / 2 - 1]}><Collider shape="cuboid" args={[DESK_W / 2 + 2, WALL_H / 2, 1]} /></T.Group>
<T.Group position={[0, WALL_H / 2, DESK_D / 2 + 1]}><Collider shape="cuboid" args={[DESK_W / 2 + 2, WALL_H / 2, 1]} /></T.Group>
<T.Group position={[-DESK_W / 2 - 1, WALL_H / 2, 0]}><Collider shape="cuboid" args={[1, WALL_H / 2, DESK_D / 2 + 2]} /></T.Group>
<T.Group position={[DESK_W / 2 + 1, WALL_H / 2, 0]}><Collider shape="cuboid" args={[1, WALL_H / 2, DESK_D / 2 + 2]} /></T.Group>

<!-- lamp -->
<T.Group position={[34, 15, -26]}><Collider shape="cylinder" args={[15, 7]} /></T.Group>
{#each PIECE_IDS as id (id)}
	{@const spot = now[id]}
	{#if spot?.on === 'desk'}
		{@const high = PIECES[id].tall / 2}
		{#key `${spot.a} ${spot.b}`}
			<T.Group position={[spot.a, high, spot.b]}><Collider shape="cylinder" args={[high, PIECES[id].half[0]]} /></T.Group>
		{/key}
	{/if}
{/each}
