<script lang="ts">
	import { dev } from '$app/env';
	import { T, useTask } from '@threlte/core';
	import { Collider, RigidBody } from '@threlte/rapier';
	import { RigidBodyType, type RigidBody as RapierBody } from '@dimforge/rapier3d-compat';
	import { onDestroy, untrack } from 'svelte';
	import * as THREE from 'three';
	import type { ItemDTO } from '#lib/shared/types';
	import { sound } from '#lib/sound/sound.svelte.ts';
	import type { DeskStore } from './desk.svelte';
	import { DRAG_Y, OPEN_BOX_POS, TRASH_POS } from './constants';
	import { cardHalfExtents, colliderPointsFor } from './geometry/card';
	import { useInteraction } from './interaction';
	import { buildItemGeometry, buildItemMaterials } from './itemAssets';

	let {
		item,
		store,
		onrest,
		oninspect,
		ontrashzone,
		ontrashdrop
	}: {
		item: ItemDTO;
		store: DeskStore;
		onrest: () => void;
		oninspect: (item: ItemDTO) => void;
		ontrashzone: (item: ItemDTO, inside: boolean) => void;
		ontrashdrop: (item: ItemDTO) => void;
	} = $props();

	const interaction = useInteraction();

	// Everything about the body is decided once; later prop changes (title edits, rest poses) don't respawn it.
	const init = untrack(() => {
		const saved = item.pos && item.rot;
		const spawn: [number, number, number] = saved
			? item.pos!
			: [
					OPEN_BOX_POS[0] + (Math.random() - 0.5) * 30,
					15 + Math.random() * 10,
					OPEN_BOX_POS[2] + 16 + Math.random() * 10
				];
		const quat = saved
			? item.rot!
			: (new THREE.Quaternion()
					.setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.4, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.4))
					.toArray() as [number, number, number, number]);
		const geometry = buildItemGeometry(item);
		const isCutout = item.kind === 'cutout' && !!item.outline && item.outline.length >= 3;
		return {
			saved: !!saved,
			spawn,
			quat,
			geometry,
			assets: buildItemAssetsOnce(),
			half: cardHalfExtents(item.widthMm, item.heightMm),
			hull: isCutout ? colliderPointsFor(geometry) : null,
			wide: item.widthMm >= item.heightMm,
			spin: saved ? undefined : ([(Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6] as [number, number, number])
		};
	});
	function buildItemAssetsOnce() {
		return buildItemMaterials(item);
	}
	onDestroy(() => {
		init.assets.dispose();
		init.geometry.dispose();
	});

	let body: RapierBody | undefined;
	let visual: THREE.Group | undefined = $state();
	let lastSaved: { p: [number, number, number]; q: [number, number, number, number] } | null = init.saved
		? { p: init.spawn, q: init.quat }
		: null;

	function created(rb: RapierBody) {
		body = rb;
		if (dev) ((window as unknown as { __cbBodies?: Map<string, RapierBody> }).__cbBodies ??= new Map()).set(item.id, rb); // read by e2e tests
		if (init.saved) rb.sleep();
	}

	function sleptNow() {
		if (!body) return;
		const t = body.translation();
		const r = body.rotation();
		const p: [number, number, number] = [t.x, t.y, t.z];
		const q: [number, number, number, number] = [r.x, r.y, r.z, r.w];
		if (lastSaved && !userMoved) {
			const dp = Math.hypot(p[0] - lastSaved.p[0], p[1] - lastSaved.p[1], p[2] - lastSaved.p[2]);
			const dq = Math.abs(q[0] * lastSaved.q[0] + q[1] * lastSaved.q[1] + q[2] * lastSaved.q[2] + q[3] * lastSaved.q[3]);
			// Settling after a restore can nudge a resting body by a few millimetres; that is not a move.
			if (dp < 2 && dq > 0.9995) return;
		}
		userMoved = false;
		lastSaved = { p, q };
		if (store.setRestPose(item.id, p, q)) onrest();
	}

	function landed() {
		if (falling) sound.tap();
		falling = false;
	}

	// ---- interaction ----
	let longPress: ReturnType<typeof setTimeout> | null = null;
	let inspecting = false;
	let dragging = false;
	let userMoved = false;
	/** Let go of, and not landed yet. */
	let falling = false;
	let lastTap = 0;
	let drop: { t: number; from: [number, number, number] } | null = null;
	const dropTask = useTask(
		(dt) => {
			if (!drop || !body) return;
			drop.t += dt;
			const k = Math.min(1, drop.t / 0.22);
			const e = k * k;
			body.setNextKinematicTranslation({
				x: drop.from[0] + (TRASH_POS[0] - drop.from[0]) * e,
				y: drop.from[1] + (TRASH_POS[1] + 38 - drop.from[1]) * e,
				z: drop.from[2] + (TRASH_POS[2] - drop.from[2]) * e
			});
			visual?.scale.setScalar(1 - 0.7 * e);
			if (k >= 1) {
				drop = null;
				dropTask.stop();
				ontrashdrop(item);
			}
		},
		{ autoStart: false }
	);

	function press(e: { nativeEvent: PointerEvent; stopPropagation: () => void }) {
		if (!body || drop) return;
		e.stopPropagation();
		interaction.pressed = true;
		inspecting = false;
		dragging = false;
		longPress = setTimeout(() => {
			longPress = null;
			inspecting = true;
			oninspect(item);
		}, 450);
		interaction.drag = {
			begin() {
				if (longPress) clearTimeout(longPress);
				longPress = null;
				if (!body || inspecting) return;
				dragging = true;
				userMoved = true;
				body.setBodyType(RigidBodyType.KinematicPositionBased, true);
				body.wakeUp();
			},
			move(x, z) {
				if (!body || !dragging) return;
				body.setNextKinematicTranslation({ x, y: DRAG_Y, z });
			},
			hoverTrash(inside) {
				ontrashzone(item, inside);
			},
			release(vx, vz, inTrash, moved) {
				if (longPress) clearTimeout(longPress);
				longPress = null;
				interaction.pressed = false;
				interaction.drag = null;
				if (!body) return;
				if (dragging) {
					dragging = false;
					falling = !inTrash;
					if (inTrash) {
						const t = body.translation();
						drop = { t: 0, from: [t.x, t.y, t.z] };
						dropTask.start();
						return;
					}
					body.setBodyType(RigidBodyType.Dynamic, true);
					body.setLinvel({ x: vx, y: 0, z: vz }, true);
					body.wakeUp();
					return;
				}
				if (!moved && !inspecting) {
					const now = performance.now();
					if (now - lastTap < 320) {
						lastTap = 0;
						const s = init.wide ? 1 : 0;
						body.setLinvel({ x: 0, y: 170, z: 0 }, true);
						body.setAngvel({ x: s * 11, y: 0, z: (1 - s) * 11 }, true);
						body.wakeUp();
					} else {
						lastTap = now;
					}
				}
			}
		};
	}
</script>

<T.Group position={init.spawn} quaternion={init.quat}>
	<RigidBody
		type="dynamic"
		ccd
		linearDamping={0.4}
		angularDamping={0.6}
		angularVelocity={init.spin}
		oncreate={created}
		onsleep={sleptNow}
		oncollisionenter={landed}
	>
		{#if init.hull}
			<Collider shape="convexHull" args={[init.hull]} density={0.1} friction={0.6} restitution={0.1} />
		{:else}
			<Collider shape="cuboid" args={init.half} density={0.1} friction={0.6} restitution={0.1} />
		{/if}
		<T.Group bind:ref={visual}>
			<T.Mesh geometry={init.geometry} material={init.assets.materials} castShadow receiveShadow onpointerdown={press} />
		</T.Group>
	</RigidBody>
</T.Group>
