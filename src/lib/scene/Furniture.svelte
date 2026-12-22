<script lang="ts">
	import { T } from '@threlte/core';
	import { Collider } from '@threlte/rapier';
	import { LAMPS, WOODS, type Decor } from '#lib/shared/decor';
	import { useAmbience } from './ambience.svelte.ts';
	import { DESK_D, DESK_HEIGHT, DESK_W, WALL_H } from './constants';
	import Plant from './props/Plant.svelte';

	let { decor }: { decor: Decor } = $props();
	const ambience = useAmbience();
	const wood = $derived(WOODS[decor.wood]);
	const lamp = $derived(LAMPS[decor.lamp]);
</script>

<!-- desk -->
<T.Mesh position={[0, -2, 0]} castShadow receiveShadow>
	<T.BoxGeometry args={[DESK_W, 4, DESK_D]} />
	<T.MeshStandardMaterial color={wood.top} roughness={0.75} />
</T.Mesh>
{#each [[-1, -1], [1, -1], [-1, 1], [1, 1]] as [sx, sz]}
	<T.Mesh position={[sx * (DESK_W / 2 - 5), -DESK_HEIGHT / 2 - 2, sz * (DESK_D / 2 - 5)]} castShadow>
		<T.BoxGeometry args={[6, DESK_HEIGHT - 4, 6]} />
		<T.MeshStandardMaterial color={wood.legs} roughness={0.8} />
	</T.Mesh>
{/each}
<!-- thicker than it looks, so anything that sinks in is pushed back up, never out of the bottom -->
<T.Group position={[0, -20, 0]}><Collider shape="cuboid" args={[DESK_W / 2, 20, DESK_D / 2]} friction={0.7} restitution={0.05} /></T.Group>
<!-- invisible walls -->
<T.Group position={[0, WALL_H / 2, -DESK_D / 2 - 1]}><Collider shape="cuboid" args={[DESK_W / 2 + 2, WALL_H / 2, 1]} /></T.Group>
<T.Group position={[0, WALL_H / 2, DESK_D / 2 + 1]}><Collider shape="cuboid" args={[DESK_W / 2 + 2, WALL_H / 2, 1]} /></T.Group>
<T.Group position={[-DESK_W / 2 - 1, WALL_H / 2, 0]}><Collider shape="cuboid" args={[1, WALL_H / 2, DESK_D / 2 + 2]} /></T.Group>
<T.Group position={[DESK_W / 2 + 1, WALL_H / 2, 0]}><Collider shape="cuboid" args={[1, WALL_H / 2, DESK_D / 2 + 2]} /></T.Group>

<!-- lamp -->
<T.Group position={[34, 0, -28]}>
	<T.Mesh position={[0, 1, 0]} castShadow>
		<T.CylinderGeometry args={[6, 7, 2, 12]} />
		<T.MeshStandardMaterial color="#5b4636" />
	</T.Mesh>
	<T.Mesh position={[0, 16, 0]} castShadow>
		<T.CylinderGeometry args={[0.8, 0.8, 30, 6]} />
		<T.MeshStandardMaterial color="#5b4636" />
	</T.Mesh>
	<T.Mesh position={[0, 32, 0]} castShadow>
		<T.ConeGeometry args={[9, 9, 12, 1, true]} />
		<T.MeshStandardMaterial color={lamp.shade} side={2} emissive={lamp.glow} emissiveIntensity={ambience.current.lampGlow} />
	</T.Mesh>
</T.Group>
<T.Group position={[34, 15, -28]}><Collider shape="cylinder" args={[15, 7]} /></T.Group>

<!-- plant -->
{#if decor.plant !== 'none'}
	<T.Group position={[54, 0, -26]}><Plant kind={decor.plant} /></T.Group>
	<T.Group position={[54, 10, -26]}><Collider shape="cylinder" args={[10, 5]} /></T.Group>
{/if}
