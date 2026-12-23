<script lang="ts">
	import { T, useTask, useThrelte } from '@threlte/core';
	import { onDestroy, onMount } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import * as THREE from 'three';
	import type { Arranger } from '#lib/arrange/Arranger.svelte.ts';
	import type { PaintView } from '#lib/paint/wall';
	import { BACKDROPS, LAMPS, WALLS, WOODS, type Decor, type PropId } from '#lib/shared/decor';
	import { PIECES, PIECE_IDS, pieceOf, places, pose, type FurnitureId, type PieceId, type Spot } from '#lib/shared/pieces';
	import type { ScanFiles } from '#lib/scan/ScanFiles';
	import ScanPieces from '#lib/scan/ScanPieces.svelte';
	import { sound } from '#lib/sound/sound.svelte.ts';
	import { useAmbience } from './ambience.svelte.ts';
	import { newHolder, type Holders } from './holder';
	import Glow from './props/Glow.svelte';
	import WallClock from './props/WallClock.svelte';
	import { wallpaper } from './props/wallpaper';
	import SkyPane from './SkyPane.svelte';
	import Outside from './weather/Outside.svelte';
	import { BAKED, loadStudio, PaintLayer, relativeTint, type Studio } from './room/studio';

	let { decor, paint, arrange, scans, onready, onfail }: { decor: Decor; paint?: PaintView; arrange?: Arranger; scans?: ScanFiles; onready: () => void; onfail: () => void } = $props();
	const ambience = useAmbience();
	const { scene, invalidate } = useThrelte();
	const a = $derived(ambience.current);

	let studio = $state.raw<Studio | null>(null);
	let gone = false;
	onMount(() => {
		loadStudio().then(
			(s) => {
				if (gone) return s.dispose();
				build(s);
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

	/** Where everything is now; a piece being dragged is under the finger. */
	const now = $derived(arrange?.on ? arrange.places : places(decor));

	/** The furniture, and every scan while it is in the room. */
	const holders: Holders = new Map();
	const holderOf = (group: string): FurnitureId | null => (group === 'cat' ? 'chair' : group.startsWith('plant-') ? 'plant' : group in PIECES ? (group as FurnitureId) : null);
	const SHADOW = 0.75;

	function build(s: Studio) {
		for (const id of PIECE_IDS) {
			holders.set(id, newHolder(id));
		}
		for (const [group, [x, y, z]] of Object.entries(s.anchors)) {
			const id = holderOf(group)!;
			const holder = holders.get(id)!;
			const { kind } = PIECES[id];
			for (const part of s.parts) {
				if (part.group !== group && !(group === 'chair' && part.group === 'cat')) continue;
				// Plants on the beam keep the height they were modelled at.
				part.mesh.position.sub(corner.set(x, kind === 'beam' ? 0 : y, z));
				holder.body.add(part.mesh);
			}
			if (kind === 'beam') continue; // nothing near enough to fall on
			const mesh = s.shadow(group, kind === 'wall');
			mesh.renderOrder = PIECES[id].flat ? -2 : -1;
			holder.at.add(mesh);
			holder.shadows.push({ group, mesh });
		}
		for (const { id, body } of holders.values()) {
			arrange?.bodies.set(id, body);
			if (body.children.length) arrange?.boxes.set(id, new THREE.Box3().setFromObject(body, true));
		}
	}
	const corner = new THREE.Vector3();
	onDestroy(() => {
		for (const { shadows } of holders.values())
			for (const { mesh } of shadows) {
				mesh.geometry.dispose();
				mesh.material.dispose();
			}
	});

	const has = (id: PropId) => decor.props.includes(id);
	const shown = (group: string) => {
		if (group.startsWith('plant-')) return group === `plant-${decor.plant}`;
		return holderOf(group) && group !== 'cat' ? true : group === 'base' || has(group as PropId);
	};

	const wall = $derived(WALLS[decor.wall]);
	const paper = $derived(wallpaper(wall));
	$effect(() => {
		const t = paper;
		return () => t?.dispose();
	});

	$effect(() => {
		const glow = ambience.lightning * 0.07;
		studio?.mix.set(a.bake[0] + glow, a.bake[1], a.bake[2] + glow);
		invalidate();
	});
	$effect(() => {
		if (!studio) return;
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
			} else if (tint === 'glass') uniforms.glow.value.set('#ffffff').multiplyScalar(0.25 * (1 - a.bake[2] * 0.85));
			else if (tint === 'bulb') uniforms.glow.value.set('#ffd9a0').multiplyScalar(0.3 + a.lampGlow);
			else if (tint === 'fairy') uniforms.glow.value.set('#ffce85').multiplyScalar(0.55 + a.lampGlow * 0.7);
		}
		for (const id of PIECE_IDS) for (const { group, mesh } of holders.get(id)!.shadows) mesh.visible = shown(group);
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

	// The cat's coat is only a colour; the light on it stays the same.
	$effect(() => {
		for (const { wear } of studio?.parts ?? []) wear?.(decor.coat);
		invalidate();
	});

	const day = new THREE.Color();
	const night = new THREE.Color();
	$effect(() => {
		const b = BACKDROPS[decor.backdrop];
		scene.background = day.set(b.day).lerp(night.set(b.night), a.bake[2] - a.lamplit * 0.6).clone();
		invalidate();
	});

	// The cat breathes slowly, unless the viewer prefers less motion.
	const CUSHION_Y = 44.6; // above the foot of its chair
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

	// Pieces glide to where they belong. Pictures come off the wall towards the room, the rest is lifted up.
	const LIFT = 5;
	/** How thick the rugs under a spot are. Things sink into the pile a little, but their shadows and other rugs lie on top. */
	const RUGS = [
		{ id: 'rug', thick: 2, reach: 90 },
		{ id: 'kilim', thick: 1.5, reach: 78 }
	] as const;
	function pile(id: PieceId, spot: Spot): number {
		if (spot.on !== 'floor') return 0;
		let high = 0;
		for (const rug of RUGS) {
			const under = now[rug.id];
			if (rug.id === id) break; // later rugs lie on earlier ones
			if (under && Math.hypot(spot.a - under.a, spot.b - under.b) < rug.reach) high += rug.thick;
		}
		return high;
	}
	/** The kilim is flat and stiff: what stands on it isn't sunk into it, but stands on top. */
	function onKilim(id: PieceId, { on, a, b }: Spot): boolean {
		const { kilim } = now;
		if (!kilim || on !== 'floor' || pieceOf(id, decor.scans)?.flat) return false;
		const q = (kilim.turn * Math.PI) / 180;
		const [dx, dz] = [a - kilim.a, b - kilim.b];
		return Math.abs(dx * Math.cos(q) - dz * Math.sin(q)) < 45 && Math.abs(dx * Math.sin(q) + dz * Math.cos(q)) < 30;
	}
	const parentOf = (id: PieceId) => (now[id]?.on === 'table' ? 'table' : null);
	useTask((dt) => {
		if (!studio) return;
		const calm = prefersReducedMotion.current;
		const step = Math.min(dt, 0.05);
		const heldId = arrange?.held?.id;
		for (const holder of holders.values()) {
			const { id, at, body } = holder;
			const spot = now[id];
			const piece = pieceOf(id, decor.scans);
			if (!spot || !piece) {
				at.visible = false;
				holder.settled = false;
				continue;
			}
			const to = pose(spot, now.table);
			const { kind } = piece;
			const high = pile(id, spot);
			const raised = piece.flat ? high : onKilim(id, spot) ? 1.3 : 0;
			to.y += raised;
			const held = !!heldId && (heldId === id || heldId === parentOf(id));
			at.visible = true;
			if (!holder.settled || calm) {
				if (!holder.settled && !calm && arrange?.on) holder.lift = 22; // fresh from the basket: it drops in
				at.position.set(to.x, to.y, to.z);
				at.rotation.y = to.turn;
				holder.settled = true;
			}
			const k = 1 - Math.exp(-step * (held ? 20 : 11));
			const [mx, mz] = [(to.x - at.position.x) * k, (to.z - at.position.z) * k];
			at.position.x += mx;
			at.position.y += (to.y - at.position.y) * k;
			at.position.z += mz;
			at.rotation.y += Math.atan2(Math.sin(to.turn - at.rotation.y), Math.cos(to.turn - at.rotation.y)) * k;

			const was = holder.lift;
			holder.lift += ((held ? LIFT : 0) - was) * (1 - Math.exp(-step * 13));
			if (was > 0.8 && holder.lift <= 0.8 && !held) {
				holder.landed = 0;
				sound.thud();
			}
			holder.landed += step;
			const wall = kind === 'wall';
			body.position.set(0, wall ? 0 : holder.lift, wall ? holder.lift : 0);
			// Weight: it leans back against the way it is pulled, and gives a little when it lands.
			const lean = (v: number) => THREE.MathUtils.clamp(v / Math.max(step, 0.001) / 900, -0.14, 0.14);
			const [c, s] = [Math.cos(at.rotation.y), Math.sin(at.rotation.y)];
			const [lx, lz] = held && !calm && !wall ? [mx * c - mz * s, mx * s + mz * c] : [0, 0];
			const sway = 1 - Math.exp(-step * 9);
			body.rotation.z += (lean(lx) - body.rotation.z) * sway;
			body.rotation.x += (lean(-lz) - body.rotation.x) * sway;
			const give = calm || holder.landed > 0.5 ? 0 : Math.sin(holder.landed * 22) * Math.exp(-holder.landed * 9) * 0.05;
			if (!wall && kind !== 'beam') body.scale.set(1 + give * 0.5, 1 - give, 1 + give * 0.5);

			for (const { mesh } of holder.shadows) {
				const up = holder.lift / LIFT;
				if (wall) mesh.position.z = 0.4;
				else mesh.position.y = 0.4 + high - raised;
				mesh.scale.setScalar(1 + up * 0.06);
				mesh.material.opacity = SHADOW * Math.max(0.35, 1 - up * 0.35);
			}
		}
		invalidate();
	});
	/** Carried by a piece instead of standing in the room by itself. */
	const onto = (body: THREE.Object3D) => ({ ref }: { ref: THREE.Object3D }) => {
		body.add(ref);
		return () => body.remove(ref);
	};
	const clock = $derived(studio && holders.get('clock'));
	const candle = $derived(studio && holders.get('candle'));
	const floorlamp = $derived(studio && holders.get('floorlamp'));
</script>

{#if studio}
	{#each studio.parts.filter((p) => !p.mesh.parent) as { mesh } (mesh.uuid)}
		<T is={mesh} dispose={false} />
	{/each}
	{#each PIECE_IDS as id (id)}
		<T is={holders.get(id)!.at} dispose={false} />
	{/each}
	{#if scans}<ScanPieces scans={decor.scans} files={scans} {holders} {arrange} />{/if}
	<SkyPane />
	<Outside weather={decor.weather} />
	<Glow position={[34, 29, -24]} size={95} color="#ffa24d" strength={a.lampGlow * 0.42} />
	{#if clock}<T.Group attach={onto(clock.body)}><WallClock /></T.Group>{/if}
	{#if floorlamp}<T.Group attach={onto(floorlamp.body)}><Glow position={[0, 134, 2]} size={105} color="#ffa24d" strength={a.lampGlow * 0.4} /></T.Group>{/if}
	{#if candle && a.lampGlow > 0.3}
		<T.Group attach={onto(candle.body)}>
			<T.Mesh position={[0, 8.6, 0]} scale={[0.75, 1.5, 0.75]} raycast={() => {}}>
				<T.SphereGeometry args={[1, 8, 8]} />
				<T.MeshBasicMaterial color="#ffe2a0" />
			</T.Mesh>
			<Glow position={[0, 8.6, 0.6]} size={28} color="#ff9e48" strength={a.lampGlow * 0.7} />
		</T.Group>
	{/if}
{/if}
