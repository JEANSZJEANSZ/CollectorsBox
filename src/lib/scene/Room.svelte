<script lang="ts">
	import { T } from '@threlte/core';
	import { onDestroy } from 'svelte';
	import { WALLS, type Decor } from '#lib/shared/decor';
	import { FLOOR_Y } from './constants';
	import Books from './props/Books.svelte';
	import Cat from './props/Cat.svelte';
	import FairyLights from './props/FairyLights.svelte';
	import Picture from './props/Picture.svelte';
	import Rug from './props/Rug.svelte';
	import WallClock from './props/WallClock.svelte';
	import { boardTexture, panelTexture } from './props/surfaces';
	import { wallpaper } from './props/wallpaper';

	let { decor }: { decor: Decor } = $props();

	const WALL_W = 600;
	const WALL_H = 260;
	/** Height of the painted panelling, measured from the desk top (y = 0). */
	const RAIL_Y = 2;
	const PANEL_H = RAIL_Y - FLOOR_Y;
	const floor = boardTexture(6, 11, true);
	floor.repeat.set(3, 4);
	const panels = panelTexture();
	panels.repeat.set(WALL_W / 9, 1);
	onDestroy(() => {
		floor.dispose();
		panels.dispose();
	});
	const wall = $derived(WALLS[decor.wall]);
	const paper = $derived(wallpaper(wall, WALL_W, WALL_H));
	$effect(() => {
		const t = paper;
		return () => t?.dispose();
	});
</script>

<T.Mesh position={[0, FLOOR_Y, 0]} rotation.x={-Math.PI / 2} receiveShadow>
	<T.PlaneGeometry args={[600, 400]} />
	<T.MeshStandardMaterial map={floor} color="#b98558" roughness={0.85} />
</T.Mesh>
<T.Mesh position={[0, 50, -100]} receiveShadow>
	<T.PlaneGeometry args={[WALL_W, WALL_H]} />
	{#if paper}
		<T.MeshStandardMaterial map={paper} roughness={1} />
	{:else}
		<T.MeshStandardMaterial color={wall.color} roughness={1} />
	{/if}
</T.Mesh>

<!-- painted panelling, rail and skirting -->
<T.Mesh position={[0, FLOOR_Y + PANEL_H / 2, -99.4]} receiveShadow>
	<T.PlaneGeometry args={[WALL_W, PANEL_H]} />
	<T.MeshStandardMaterial map={panels} color="#f3e6cd" roughness={0.9} />
</T.Mesh>
<T.Mesh position={[0, RAIL_Y, -98.8]} castShadow receiveShadow>
	<T.BoxGeometry args={[WALL_W, 3, 2.6]} />
	<T.MeshStandardMaterial color="#f7ecd6" roughness={0.8} />
</T.Mesh>
<T.Mesh position={[0, FLOOR_Y + 5, -98.8]} receiveShadow>
	<T.BoxGeometry args={[WALL_W, 10, 2]} />
	<T.MeshStandardMaterial color="#f0e2c8" roughness={0.8} />
</T.Mesh>

<!-- Room props have no colliders: keepsakes only ever live on the desk. -->
{#if decor.props.includes('rug')}<Rug />{/if}
{#if decor.props.includes('lights')}<FairyLights />{/if}
{#if decor.props.includes('clock')}<WallClock />{/if}
{#if decor.props.includes('picture')}<Picture wood={decor.wood} />{/if}
{#if decor.props.includes('books')}<Books />{/if}
{#if decor.props.includes('cat')}<Cat />{/if}
