<script lang="ts">
	import { T } from '@threlte/core';
	import { Collider } from '@threlte/rapier';
	import type * as THREE from 'three';
	import { DESK_D, DESK_HEIGHT, DESK_W, FLOOR_Y, WALL_H } from './constants';

	const WOOD = '#d2a574';
	const WOOD_DARK = '#a47b52';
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
	const leaves: [number, number, number, number][] = [
		[0, 13, 0, 5],
		[-3.5, 10, 1.5, 3.6],
		[3.2, 11, -1, 3.8],
		[0.5, 17, 1, 3.2]
	];
</script>

<!-- light -->
<T.AmbientLight color="#fff1dc" intensity={1.6} />
<T.HemisphereLight args={['#fff6e6', '#8a6a4d', 0.6]} />
<T.DirectionalLight
	bind:ref={sun}
	color="#ffe2b8"
	intensity={1.7}
	position={[-70, 130, 90]}
	castShadow
	shadow.mapSize={[1024, 1024]}
	shadow.bias={-0.0004}
	shadow.radius={4}
/>
<T.PointLight color="#ffb460" intensity={900} distance={160} decay={1.6} position={[34, 30, -28]} />

<!-- room -->
<T.Mesh position={[0, FLOOR_Y, 0]} rotation.x={-Math.PI / 2} receiveShadow>
	<T.PlaneGeometry args={[600, 400]} />
	<T.MeshStandardMaterial color="#a07e5c" roughness={0.9} />
</T.Mesh>
<T.Mesh position={[0, 50, -100]} receiveShadow>
	<T.PlaneGeometry args={[600, 260]} />
	<T.MeshStandardMaterial color="#efe0c8" roughness={1} />
</T.Mesh>
<!-- window -->
<T.Mesh position={[-95, 70, -99.5]}>
	<T.PlaneGeometry args={[46, 56]} />
	<T.MeshBasicMaterial color="#fff3cf" />
</T.Mesh>
<T.Mesh position={[-95, 70, -99.3]}>
	<T.BoxGeometry args={[2, 56, 0.8]} />
	<T.MeshStandardMaterial color="#d9c4a0" />
</T.Mesh>
<T.Mesh position={[-95, 70, -99.3]}>
	<T.BoxGeometry args={[46, 2, 0.8]} />
	<T.MeshStandardMaterial color="#d9c4a0" />
</T.Mesh>

<!-- desk -->
<T.Mesh position={[0, -2, 0]} castShadow receiveShadow>
	<T.BoxGeometry args={[DESK_W, 4, DESK_D]} />
	<T.MeshStandardMaterial color={WOOD} roughness={0.75} />
</T.Mesh>
{#each [[-1, -1], [1, -1], [-1, 1], [1, 1]] as [sx, sz]}
	<T.Mesh position={[sx * (DESK_W / 2 - 5), -DESK_HEIGHT / 2 - 2, sz * (DESK_D / 2 - 5)]} castShadow>
		<T.BoxGeometry args={[6, DESK_HEIGHT - 4, 6]} />
		<T.MeshStandardMaterial color={WOOD_DARK} roughness={0.8} />
	</T.Mesh>
{/each}
<T.Group position={[0, -5, 0]}><Collider shape="cuboid" args={[DESK_W / 2, 5, DESK_D / 2]} friction={0.7} restitution={0.05} /></T.Group>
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
		<T.MeshStandardMaterial color="#e9b24e" side={2} emissive="#ffb050" emissiveIntensity={0.6} />
	</T.Mesh>
</T.Group>
<T.Group position={[34, 15, -28]}><Collider shape="cylinder" args={[15, 7]} /></T.Group>

<!-- plant -->
<T.Group position={[54, 0, -26]}>
	<T.Mesh position={[0, 4, 0]} castShadow>
		<T.CylinderGeometry args={[5, 4, 8, 10]} />
		<T.MeshStandardMaterial color="#c8704d" roughness={0.8} />
	</T.Mesh>
	{#each leaves as [x, y, z, r]}
		<T.Mesh position={[x, y, z]} castShadow>
			<T.IcosahedronGeometry args={[r, 0]} />
			<T.MeshStandardMaterial color="#6f9a5a" flatShading />
		</T.Mesh>
	{/each}
</T.Group>
<T.Group position={[54, 10, -26]}><Collider shape="cylinder" args={[10, 5]} /></T.Group>
