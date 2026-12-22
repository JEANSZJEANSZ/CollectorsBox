<script lang="ts">
	import { T } from '@threlte/core';
	import { onDestroy } from 'svelte';
	import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
	import { Collider } from '@threlte/rapier';
	import { LAMPS, WOODS, type Decor } from '#lib/shared/decor';
	import { useAmbience } from './ambience.svelte.ts';
	import { DESK_D, DESK_HEIGHT, DESK_W, WALL_H } from './constants';
	import Candle from './props/Candle.svelte';
	import DeskMat from './props/DeskMat.svelte';
	import Glow from './props/Glow.svelte';
	import Mug from './props/Mug.svelte';
	import Plant from './props/Plant.svelte';
	import { boardTexture } from './props/surfaces';

	let { decor }: { decor: Decor } = $props();
	const ambience = useAmbience();
	const wood = $derived(WOODS[decor.wood]);
	const lamp = $derived(LAMPS[decor.lamp]);
	const glow = $derived(ambience.current.lampGlow);

	const grain = boardTexture(5, 7);
	const drawerGrain = boardTexture(1, 23);
	const slab = new RoundedBoxGeometry(DESK_W, 4, DESK_D, 3, 1.4);
	const drawer = new RoundedBoxGeometry(49, 7.4, 1.6, 2, 0.6);
	onDestroy(() => {
		grain.dispose();
		drawerGrain.dispose();
		slab.dispose();
		drawer.dispose();
	});
</script>

<!-- desk -->
<T.Mesh geometry={slab} dispose={false} position={[0, -2, 0]} castShadow receiveShadow>
	<T.MeshStandardMaterial map={grain} color={wood.top} roughness={0.62} />
</T.Mesh>
<!-- frame under the top, with two drawers facing the room -->
<T.Mesh position={[0, -8.5, 0]} castShadow receiveShadow>
	<T.BoxGeometry args={[DESK_W - 8, 9, DESK_D - 6]} />
	<T.MeshStandardMaterial color={wood.legs} roughness={0.8} />
</T.Mesh>
{#each [-26, 26] as x}
	<T.Mesh geometry={drawer} dispose={false} position={[x, -8.6, DESK_D / 2 - 2.6]} receiveShadow>
		<T.MeshStandardMaterial map={drawerGrain} color={wood.top} roughness={0.65} />
	</T.Mesh>
	<T.Mesh position={[x, -8.6, DESK_D / 2 - 0.8]} castShadow>
		<T.SphereGeometry args={[1.5, 10, 8]} />
		<T.MeshStandardMaterial color="#d9a441" roughness={0.35} metalness={0.4} />
	</T.Mesh>
{/each}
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
	<T.Mesh position={[0, 1, 0]} castShadow receiveShadow>
		<T.CylinderGeometry args={[5.4, 6.4, 2, 20]} />
		<T.MeshStandardMaterial color="#b98236" roughness={0.4} metalness={0.35} />
	</T.Mesh>
	<T.Mesh position={[0, 7.5, 0]} castShadow>
		<T.SphereGeometry args={[4.6, 14, 10]} />
		<T.MeshStandardMaterial color="#e8d5b0" roughness={0.5} />
	</T.Mesh>
	<T.Mesh position={[0, 17, 0]} castShadow>
		<T.CylinderGeometry args={[0.8, 0.8, 14, 8]} />
		<T.MeshStandardMaterial color="#b98236" roughness={0.4} metalness={0.35} />
	</T.Mesh>
	<!-- open drum shade: from above you look in at the bulb -->
	<T.Mesh position={[0, 29, 0]} castShadow>
		<T.CylinderGeometry args={[6.6, 11, 13, 24, 1, true]} />
		<T.MeshStandardMaterial color={lamp.shade} side={2} roughness={0.9} emissive={lamp.glow} emissiveIntensity={glow * 0.75} />
	</T.Mesh>
	{#each [[35.5, 6.7], [22.6, 11.1]] as [y, r]}
		<T.Mesh position={[0, y, 0]} rotation.x={Math.PI / 2}>
			<T.TorusGeometry args={[r, 0.35, 6, 24]} />
			<T.MeshStandardMaterial color="#f6e7c6" emissive={lamp.glow} emissiveIntensity={glow * 0.4} />
		</T.Mesh>
	{/each}
	<T.Mesh position={[0, 28, 0]}>
		<T.SphereGeometry args={[2.8, 12, 10]} />
		<T.MeshStandardMaterial color="#fff3d6" emissive="#ffdf9e" emissiveIntensity={glow * 1.6} />
	</T.Mesh>
	<Glow position={[0, 29, 2]} size={95} color="#ffa24d" strength={glow * 0.5} />
</T.Group>
<T.Group position={[34, 15, -28]}><Collider shape="cylinder" args={[15, 7]} /></T.Group>

<!-- plant -->
{#if decor.plant !== 'none'}
	<T.Group position={[54, 0, -26]}><Plant kind={decor.plant} /></T.Group>
	<T.Group position={[54, 10, -26]}><Collider shape="cylinder" args={[10, 5]} /></T.Group>
{/if}

<!-- Kept to the back edge, out of the way of the keepsakes. -->
{#if decor.props.includes('mat')}<DeskMat />{/if}
{#if decor.props.includes('mug')}<Mug />{/if}
{#if decor.props.includes('candle')}<Candle />{/if}
