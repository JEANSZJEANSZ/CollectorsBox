<script lang="ts">
	import { T, useTask, useThrelte } from '@threlte/core';
	import { onDestroy, onMount } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import * as THREE from 'three';
	import type { PaintView } from '#lib/paint/wall';
	import { BACKDROPS, LAMPS, WALLS, WOODS, type Decor, type PropId } from '#lib/shared/decor';
	import type { Vec3 } from '#lib/shared/types';
	import { useAmbience } from './ambience.svelte.ts';
	import { FLOOR_Y } from './constants';
	import Glow from './props/Glow.svelte';
	import { glowTexture } from './props/surfaces';
	import WallClock from './props/WallClock.svelte';
	import { wallpaper } from './props/wallpaper';
	import SkyPane from './SkyPane.svelte';
	import { BAKED, loadStudio, PaintLayer, relativeTint, type Studio } from './room/studio';

	let { decor, paint, onready, onfail }: { decor: Decor; paint?: PaintView; onready: () => void; onfail: () => void } = $props();
	const ambience = useAmbience();
	const { scene, invalidate } = useThrelte();
	const a = $derived(ambience.current);

	let studio = $state.raw<Studio | null>(null);
	let gone = false;
	onMount(() => {
		loadStudio().then(
			(s) => {
				if (gone) return s.dispose();
				studio = s;
				onready();
			},
			(e) => {
				console.error('The room failed to load', e);
				if (!gone) onfail();
			}
		);
	});
	onDestroy(() => {
		gone = true;
		studio?.dispose();
		scene.background = null;
	});

	const has = (id: PropId) => decor.props.includes(id);
	const shown = (group: string) => group === 'base' || (group.startsWith('plant-') ? group === `plant-${decor.plant}` : has(group as PropId));

	const wall = $derived(WALLS[decor.wall]);
	const paper = $derived(wallpaper(wall));
	$effect(() => {
		const t = paper;
		return () => t?.dispose();
	});

	$effect(() => {
		if (!studio) return;
		studio.mix.set(...a.bake);
		const warm = new THREE.Color(LAMPS[decor.lamp].glow);
		for (const { group, tint, mesh } of studio.parts) {
			mesh.visible = shown(group);
			const { uniforms } = mesh.material;
			if (tint === 'wood') relativeTint(WOODS[decor.wood].color, BAKED.wood, uniforms.tint.value);
			else if (tint === 'side') relativeTint(wall.side, BAKED.side, uniforms.tint.value);
			else if (tint === 'wall') {
				// A patterned wall brings its own colour.
				relativeTint(paper ? '#ffffff' : wall.color, BAKED.wall, uniforms.tint.value);
				uniforms.paper.value = paper;
				if ('PAPER' in mesh.material.defines !== !!paper) {
					if (paper) mesh.material.defines.PAPER = '';
					else delete mesh.material.defines.PAPER;
					mesh.material.needsUpdate = true;
				}
			} else if (tint === 'shade') {
				relativeTint(LAMPS[decor.lamp].shade, BAKED.shade, uniforms.tint.value);
				uniforms.glow.value.copy(warm).multiplyScalar(a.lampGlow * 0.5);
			} else if (tint === 'bulb') uniforms.glow.value.set('#ffd9a0').multiplyScalar(0.3 + a.lampGlow);
			else if (tint === 'fairy') uniforms.glow.value.set('#ffce85').multiplyScalar(0.55 + a.lampGlow * 0.7);
		}
		invalidate();
	});

	for (const side of ['back', 'side'] as const) {
		const layer = $derived(studio && paint ? new PaintLayer(side, paint.walls[side], studio.parts) : null);
		$effect(() => {
			const l = layer;
			return () => l?.dispose();
		});
		$effect(() => {
			layer?.show(!!paint?.walls[side].hasPaint);
			invalidate();
		});
		// Pictures are sent to the graphics card again only when they have changed.
		$effect(() => {
			void paint?.walls[side].version;
			layer?.changed('paint');
			invalidate();
		});
		$effect(() => {
			void paint?.walls[side].wetVersion;
			layer?.changed('wet');
			invalidate();
		});
	}

	const day = new THREE.Color();
	const night = new THREE.Color();
	$effect(() => {
		const b = BACKDROPS[decor.backdrop];
		scene.background = day.set(b.day).lerp(night.set(b.night), a.bake[2]).clone();
		invalidate();
	});

	// The cat breathes slowly, unless the viewer prefers less motion.
	const CUSHION_Y = -25.4;
	let time = 0;
	useTask((dt) => {
		if (!studio || prefersReducedMotion.current) return;
		time += dt;
		const breath = 1 + Math.sin(time * 1.6) * 0.022;
		for (const { group, mesh } of studio.parts) {
			if (group !== 'cat' || !mesh.visible) continue;
			mesh.userData.y ??= mesh.position.y;
			mesh.scale.y = mesh.scale.x * breath;
			mesh.position.y = CUSHION_Y + (mesh.userData.y - CUSHION_Y) * breath;
		}
	});

	// Extras can come and go, so their contact shadows are drawn here instead of stored.
	const soft = glowTexture();
	onDestroy(() => soft.dispose());
	const shadows = $derived<[at: Vec3, size: number][]>([
		...(has('mug') ? [[[15, 0.12, -24], 24] as [Vec3, number]] : []),
		...(has('candle') ? [[[-6, 0.12, -26], 14] as [Vec3, number]] : []),
		...(decor.plant !== 'none' ? [[[54, 0.12, -25], 19] as [Vec3, number]] : []),
		...(has('books') ? [[[6, FLOOR_Y + 0.4, 110], 56] as [Vec3, number]] : [])
	]);
</script>

{#if studio}
	{#each studio.parts as { mesh } (mesh.uuid)}
		<T is={mesh} dispose={false} />
	{/each}
	{#each shadows as [position, size] (position.join())}
		<T.Mesh {position} rotation.x={-Math.PI / 2} raycast={() => {}}>
			<T.PlaneGeometry args={[size, size]} />
			<T.MeshBasicMaterial map={soft} color="#2a1408" opacity={0.75} transparent depthWrite={false} />
		</T.Mesh>
	{/each}
	<SkyPane />
	{#if has('clock')}<WallClock />{/if}
	<Glow position={[34, 29, -24]} size={95} color="#ffa24d" strength={a.lampGlow * 0.42} />
	{#if has('candle') && a.lampGlow > 0.3}
		<T.Mesh position={[-6, 8.6, -26]} scale={[0.75, 1.5, 0.75]} raycast={() => {}}>
			<T.SphereGeometry args={[1, 8, 8]} />
			<T.MeshBasicMaterial color="#ffe2a0" />
		</T.Mesh>
		<Glow position={[-6, 8.6, -25.4]} size={28} color="#ff9e48" strength={a.lampGlow * 0.7} />
	{/if}
{/if}
