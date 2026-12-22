<script lang="ts">
	import { T } from '@threlte/core';
	import { WALLS, type Decor } from '#lib/shared/decor';
	import { FLOOR_Y } from './constants';
	import Books from './props/Books.svelte';
	import Cat from './props/Cat.svelte';
	import FairyLights from './props/FairyLights.svelte';
	import Picture from './props/Picture.svelte';
	import Rug from './props/Rug.svelte';
	import WallClock from './props/WallClock.svelte';
	import { wallpaper } from './props/wallpaper';

	let { decor }: { decor: Decor } = $props();

	const WALL_W = 600;
	const WALL_H = 260;
	const wall = $derived(WALLS[decor.wall]);
	const paper = $derived(wallpaper(wall, WALL_W, WALL_H));
	$effect(() => {
		const t = paper;
		return () => t?.dispose();
	});
</script>

<T.Mesh position={[0, FLOOR_Y, 0]} rotation.x={-Math.PI / 2} receiveShadow>
	<T.PlaneGeometry args={[600, 400]} />
	<T.MeshStandardMaterial color="#a07e5c" roughness={0.9} />
</T.Mesh>
<T.Mesh position={[0, 50, -100]} receiveShadow>
	<T.PlaneGeometry args={[WALL_W, WALL_H]} />
	{#if paper}
		<T.MeshStandardMaterial map={paper} roughness={1} />
	{:else}
		<T.MeshStandardMaterial color={wall.color} roughness={1} />
	{/if}
</T.Mesh>

<!-- Props have no colliders: keepsakes only ever live on the desk. -->
{#if decor.props.includes('rug')}<Rug />{/if}
{#if decor.props.includes('lights')}<FairyLights />{/if}
{#if decor.props.includes('clock')}<WallClock />{/if}
{#if decor.props.includes('picture')}<Picture wood={decor.wood} />{/if}
{#if decor.props.includes('books')}<Books />{/if}
{#if decor.props.includes('cat')}<Cat />{/if}
