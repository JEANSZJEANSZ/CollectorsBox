<script lang="ts">
	import { T, useTask, useThrelte } from '@threlte/core';
	import { onDestroy, untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import * as THREE from 'three';
	import type { WallSide } from '#lib/shared/decor';
	import { glowTexture } from '../scene/props/surfaces';
	import type { PaintSession } from './PaintSession.svelte';
	import { handleShape, hitWall, SLEEVE_RADIUS, sleeveShape, turnUpright, wireShape } from './rollerModel';
	import { swing } from './swing';
	import { ROLLERS, toCanvas, WALL_AREAS } from './wall';

	let { paint, surface }: { paint: PaintSession; surface: HTMLElement } = $props();
	const { camera, invalidate } = useThrelte();

	/** How far the roller floats off the wall when it isn't pressed, in cm. */
	const HOVER = 5;
	/** Drawn after everything else in the room. */
	const LAST = 1000;

	const cm = $derived(ROLLERS.find((r) => r.id === paint.roller)!.cm);

	const soft = glowTexture();
	const handle = handleShape();
	const ferrule = new THREE.CylinderGeometry(0.85, 1.05, 2, 16);
	const loop = new THREE.TorusGeometry(1.2, 0.16, 6, 20);
	onDestroy(() => {
		soft.dispose();
		handle.dispose();
		ferrule.dispose();
		loop.dispose();
	});
	const sleeve = $derived(sleeveShape(cm));
	const wire = $derived(wireShape(cm));
	$effect(() => {
		const old = [sleeve, wire];
		return () => old.forEach((g) => g.dispose());
	});

	/** On the wall under the pointer, turned to face the room. */
	let spot: THREE.Group | undefined = $state();
	let body: THREE.Group | undefined = $state();
	let tube: THREE.Mesh | undefined = $state();
	let shadow: THREE.Mesh | undefined = $state();

	const ray = new THREE.Raycaster();
	const pointer = new THREE.Vector2();
	const hit = { along: 0, y: 0 };
	const at = { along: 0, y: 0 };
	let pressed = $state(false);
	let lift = HOVER;
	let angle = 0;
	let spin = 0;

	// Threlte takes any prop starting with "on" for an event, so this one is set by hand.
	function wipeDepthFirst(mesh: THREE.Mesh) {
		mesh.onBeforeRender = (renderer) => renderer.clearDepth();
	}

	function pose() {
		if (!spot || !body || !tube || !shadow) return;
		body.position.z = SLEEVE_RADIUS + lift;
		body.rotation.z = angle;
		tube.rotation.x = spin;
		shadow.rotation.z = angle;
		// Further off the wall, the shadow is wider and fainter.
		shadow.scale.set(cm * 1.5 + lift * 2, 13 + lift * 2, 1);
		(shadow.material as THREE.MeshBasicMaterial).opacity = 0.75 - lift * 0.07;
		invalidate();
	}

	function place(wall: WallSide, along: number, y: number) {
		at.along = along;
		at.y = y;
		const a = WALL_AREAS[wall];
		if (a.axis === 'x') spot?.position.set(along, y, a.at);
		else spot?.position.set(a.at, y, along);
	}

	/** Moves the roller to `hit`, turning and spinning by how far it went. */
	function follow(wall: WallSide) {
		// Seen from the room, the wall with the window runs the other way.
		const dx = (hit.along - at.along) * (WALL_AREAS[wall].axis === 'x' ? 1 : -1);
		const dy = hit.y - at.y;
		const far = Math.hypot(dx, dy);
		place(wall, hit.along, hit.y);
		if (pressed && far > 0) {
			angle += swing(angle, dx, dy, far);
			if (!prefersReducedMotion.current) spin -= (dy * Math.cos(angle) - dx * Math.sin(angle)) / SLEEVE_RADIUS;
		}
	}

	function aim(wall: WallSide, e: PointerEvent, rect: DOMRect): boolean {
		pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((e.clientY - rect.top) / rect.height) * 2);
		ray.setFromCamera(pointer, camera.current);
		return hitWall(wall, ray.ray, hit);
	}

	// Start in the middle of the wall, so there is a roller to see before anything is touched.
	$effect(() => {
		const wall = paint.facing;
		if (!wall || !spot) return;
		const a = WALL_AREAS[wall];
		spot.rotation.y = a.axis === 'x' ? 0 : Math.PI / 2;
		place(wall, (a.from + a.to) / 2, (a.bottom + a.top) / 2);
		untrack(pose);
	});
	// A new width changes the shadow too.
	$effect(() => {
		void cm;
		untrack(pose);
	});

	$effect(() => {
		const side = paint.facing;
		if (!side) return;
		const wall = paint.walls[side];
		const el = surface;
		/** The one finger, pen or mouse that is painting. Any other is ignored until it lifts. */
		let active: number | null = null;

		const stop = () => {
			const id = active;
			active = null;
			pressed = false;
			wall.end();
			if (id !== null && el.hasPointerCapture(id)) el.releasePointerCapture(id);
		};
		const go = (e: PointerEvent, rect: DOMRect) => {
			if (!aim(side, e, rect)) return;
			follow(side);
			if (active === null) return;
			const p = toCanvas(side, hit.along, hit.y);
			wall.move(p.x, p.y);
		};
		const ondown = (e: PointerEvent) => {
			if ((active !== null && e.pointerId !== active) || e.button !== 0) return;
			stop(); // the same pointer again means its lift was missed
			if (!aim(side, e, el.getBoundingClientRect())) return;
			active = e.pointerId;
			try {
				el.setPointerCapture(e.pointerId);
			} catch {
				// Already lifted; painting still works without capture.
			}
			place(side, hit.along, hit.y);
			pressed = true;
			const p = toCanvas(side, hit.along, hit.y);
			wall.begin(paint.color, cm, p.x, p.y);
			pose();
		};
		const onmove = (e: PointerEvent) => {
			// Fingers only move the roller while painting; a mouse or pen also carries it about.
			if (active === null ? e.pointerType === 'touch' : e.pointerId !== active) return;
			const rect = el.getBoundingClientRect();
			// The browser bundles fast moves into one event; these are the points in between.
			const all = active === null ? undefined : e.getCoalescedEvents?.();
			if (all?.length) for (const c of all) go(c, rect);
			else go(e, rect);
			pose();
		};
		const onup = (e: PointerEvent) => {
			if (e.pointerId !== active) return;
			go(e, el.getBoundingClientRect());
			stop();
			pose();
		};
		// Taken away by the system: keep what was painted, but don't trust the last position.
		const onlost = (e: PointerEvent) => {
			if (e.pointerId === active) stop();
		};

		const touchAction = el.style.touchAction;
		el.style.touchAction = 'none'; // or the browser takes the finger for scrolling
		el.addEventListener('pointerdown', ondown);
		el.addEventListener('pointermove', onmove);
		el.addEventListener('pointerup', onup);
		el.addEventListener('pointercancel', onlost);
		el.addEventListener('lostpointercapture', onlost);
		return () => {
			el.removeEventListener('pointerdown', ondown);
			el.removeEventListener('pointermove', onmove);
			el.removeEventListener('pointerup', onup);
			el.removeEventListener('pointercancel', onlost);
			el.removeEventListener('lostpointercapture', onlost);
			el.style.touchAction = touchAction;
			stop();
		};
	});

	// Presses on and lifts off, and lets the handle hang down again. Only runs until it has settled.
	const settle = useTask(
		(dt) => {
			const target = pressed ? 0 : HOVER;
			const k = prefersReducedMotion.current ? 1 : 1 - Math.exp(-dt * 14);
			lift += (target - lift) * k;
			let turn = 0;
			if (!pressed) {
				turn = turnUpright(angle);
				angle += turn * (prefersReducedMotion.current ? 1 : 1 - Math.exp(-dt * 5));
			}
			if (Math.abs(target - lift) < 0.02 && Math.abs(turn) < 0.005) {
				lift = target;
				settle.stop();
			}
			pose();
		},
		{ autoStart: false }
	);
	$effect(() => {
		void pressed;
		untrack(settle.start);
	});

	const { back, side } = untrack(() => paint.walls);
	useTask(
		(dt) => {
			back.dry(dt);
			side.dry(dt);
		},
		{ running: () => back.drying || side.drying }
	);
	// Nothing is left to dry the paint once the roller is put away.
	onDestroy(() => {
		back.dry(Infinity);
		side.dry(Infinity);
	});
</script>

<!--
	Drawn after the whole room, with the room's depth wiped first: the roller is never hidden by a plant,
	and its own parts still cover each other properly. Being transparent is what puts it in the last pass.
-->
<T.Group bind:ref={spot}>
	<T.Mesh bind:ref={shadow} position.z={0.3} renderOrder={LAST}>
		<T.PlaneGeometry args={[1, 1]} />
		<T.MeshBasicMaterial map={soft} color="#2a1408" transparent depthTest={false} depthWrite={false} />
	</T.Mesh>
	<T.Mesh renderOrder={LAST + 1} frustumCulled={false} oncreate={wipeDepthFirst}>
		<T.PlaneGeometry args={[0.01, 0.01]} />
		<T.MeshBasicMaterial transparent colorWrite={false} depthWrite={false} />
	</T.Mesh>
	<T.Group bind:ref={body}>
		<T.Mesh bind:ref={tube} geometry={sleeve} dispose={false} renderOrder={LAST + 2}>
			<T.MeshStandardMaterial color={paint.color} vertexColors roughness={0.95} transparent />
		</T.Mesh>
		<T.Mesh geometry={wire} dispose={false} renderOrder={LAST + 2}>
			<T.MeshStandardMaterial color="#a89684" roughness={0.45} metalness={0.25} transparent />
		</T.Mesh>
		<!-- the handle leans away from the wall, where a hand would hold it -->
		<T.Group position={[0, -13.4, 3.45]} rotation.x={0.235}>
			<T.Mesh geometry={ferrule} dispose={false} position.y={-0.4} renderOrder={LAST + 2}>
				<T.MeshStandardMaterial color="#c79a55" roughness={0.4} metalness={0.3} transparent />
			</T.Mesh>
			<T.Mesh geometry={handle} dispose={false} position.y={-13.4} renderOrder={LAST + 2}>
				<T.MeshStandardMaterial color="#d8b48a" roughness={0.65} transparent />
			</T.Mesh>
			<!-- a loop of twine to hang it by -->
			<T.Mesh geometry={loop} dispose={false} position.y={-14.3} renderOrder={LAST + 2}>
				<T.MeshStandardMaterial color="#e6d3ae" roughness={0.95} transparent />
			</T.Mesh>
		</T.Group>
	</T.Group>
</T.Group>
