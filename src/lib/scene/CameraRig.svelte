<script lang="ts">
	import { T, useTask, useThrelte } from '@threlte/core';
	import { onMount, untrack } from 'svelte';
	import { cubicInOut } from 'svelte/easing';
	import { prefersReducedMotion, Tween } from 'svelte/motion';
	import * as THREE from 'three';
	import type { Arranger } from '#lib/arrange/Arranger.svelte.ts';
	import type { PaintView } from '#lib/paint/wall';
	import type { WallSide } from '#lib/shared/decor';
	import { useInteraction } from './interaction';
	import { askForTilt, createTilt, MAX_PITCH, MAX_YAW } from './tilt';
	import { blendShots, deskShot, roomShot, wallShot, type Shot, type View } from './view';

	let { view, cover, paint, arrange }: { view: View; /** Pixels at the bottom hidden by a panel. */ cover: number; paint?: PaintView; arrange?: Arranger } = $props();
	const { size } = useThrelte();
	const interaction = useInteraction();
	const TARGET = new THREE.Vector3();
	/** Room on screen for the buttons at the top and bottom, while the whole studio is shown. */
	const TOP = 64;
	const BOTTOM = 124;

	/** A wall being painted comes before the room or the desk. 'close' is the desk, seen above the panel. */
	const place = $derived(paint?.facing ?? (arrange?.on ? (arrange.near ? 'close' : 'room') : view));
	/** The view holds still under a roller, or a piece being moved. */
	const still = $derived(!!paint?.facing || !!arrange?.on);
	/** Where the camera is or is gliding to, and how far along it is. */
	let to: WallSide | View | 'close' = untrack(() => place);
	const glide = new Tween(1, { duration: 1500, easing: cubicInOut });
	/** `lift` is how much of the picture's shift above the panel applies: all of it, except at the desk. */
	type Frame = { shot: Shot; lift: number };
	let now: Frame | undefined;
	let start: Frame | undefined;
	$effect(() => {
		if (place === to) return;
		to = place;
		// Starting from what is on screen, so a change of mind halfway doesn't jump.
		start = now;
		void glide.set(0, { duration: 0 });
		void glide.set(1, prefersReducedMotion.current ? { duration: 0 } : undefined);
	});
	let bottom = BOTTOM;

	function frame(aspect: number, free: number): Frame {
		if (to === 'desk') return { shot: deskShot(aspect), lift: 0 };
		if (to === 'close') return { shot: deskShot(aspect), lift: 1 };
		return { shot: to === 'room' ? roomShot(aspect, free) : wallShot(to, aspect, free), lift: 1 };
	}

	let cam: THREE.PerspectiveCamera | undefined = $state();
	let yaw = 0;
	let pitch = 0;
	let yawTarget = 0;
	let pitchTarget = 0;

	const looks = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === 'CANVAS' || 'look' in t.dataset);

	onMount(() => {
		let drag: { x: number; y: number } | null = null;
		const ondown = (e: PointerEvent) => {
			drag = looks(e.target) ? { x: e.clientX, y: e.clientY } : null;
		};
		const onmove = (e: PointerEvent) => {
			if (!drag || still || interaction.pressed || interaction.drag) return;
			// The whole room can be turned much further than the desk.
			const far = view === 'room' ? 5 : 1;
			yawTarget = THREE.MathUtils.clamp(-(e.clientX - drag.x) * 0.0006 * far, -MAX_YAW * far, MAX_YAW * far);
			pitchTarget = THREE.MathUtils.clamp((e.clientY - drag.y) * 0.0004, -MAX_PITCH, MAX_PITCH);
		};
		const onup = () => {
			drag = null;
			yawTarget = 0;
			pitchTarget = 0;
		};
		const tilt = createTilt();
		const onorient = (e: DeviceOrientationEvent) => {
			if (drag || prefersReducedMotion.current || e.gamma == null || e.beta == null) return;
			({ yaw: yawTarget, pitch: pitchTarget } = tilt.read(e.beta, e.gamma));
		};
		// Picked up again, probably at another angle.
		const onvisible = () => tilt.reset();
		// A tap ends in a click; a drag across the desk doesn't, so this never interrupts one.
		const ontap = async (e: MouseEvent) => {
			if (prefersReducedMotion.current || !looks(e.target)) return;
			const api = typeof DeviceOrientationEvent === 'undefined' ? undefined : DeviceOrientationEvent;
			let store: Storage;
			try {
				store = localStorage;
			} catch {
				return;
			}
			if (!(await askForTilt(api, store))) return;
			// Listen afresh: a listener added before the yes may never be called.
			window.removeEventListener('deviceorientation', onorient);
			if (alive) window.addEventListener('deviceorientation', onorient);
		};
		let alive = true;
		window.addEventListener('pointerdown', ondown);
		window.addEventListener('pointermove', onmove);
		window.addEventListener('pointerup', onup);
		window.addEventListener('pointercancel', onup);
		window.addEventListener('deviceorientation', onorient);
		document.addEventListener('visibilitychange', onvisible);
		window.addEventListener('click', ontap);
		return () => {
			alive = false;
			document.removeEventListener('visibilitychange', onvisible);
			window.removeEventListener('click', ontap);
			window.removeEventListener('pointerdown', ondown);
			window.removeEventListener('pointermove', onmove);
			window.removeEventListener('pointerup', onup);
			window.removeEventListener('pointercancel', onup);
			window.removeEventListener('deviceorientation', onorient);
		};
	});

	useTask((dt) => {
		if (!cam) return;
		// No looking round, by drag or by tilt.
		if (still) yawTarget = pitchTarget = 0;
		const k = still && prefersReducedMotion.current ? 1 : 1 - Math.exp(-dt * 6);
		yaw += (yawTarget - yaw) * k;
		pitch += (pitchTarget - pitch) * k;
		const { width, height } = size.current;
		const aspect = width / Math.max(1, height);
		bottom += (Math.max(cover + 12, BOTTOM) - bottom) * k;
		const free = Math.max(0.3, (height - TOP - bottom) / height);
		now = frame(aspect, free);
		if (start && glide.current < 1) {
			const { shot, lift } = now;
			now = { shot: blendShots(start.shot, shot, glide.current), lift: start.lift + (lift - start.lift) * glide.current };
		}
		const { shot, lift } = now;
		const el = shot.elevation + pitch;
		const az = shot.azimuth + yaw;
		TARGET.fromArray(shot.target);
		cam.position.set(
			TARGET.x + shot.distance * Math.cos(el) * Math.sin(az),
			TARGET.y + shot.distance * Math.sin(el),
			TARGET.z + shot.distance * Math.cos(el) * Math.cos(az)
		);
		cam.aspect = aspect;
		cam.fov = shot.fov;
		cam.lookAt(TARGET);
		// Centre the room or the wall in the free space between the buttons.
		const shift = ((bottom - TOP) / 2) * lift;
		if (shift > 0.5) cam.setViewOffset(width, height, 0, shift, width, height);
		else cam.clearViewOffset();
		cam.updateProjectionMatrix();
	});
</script>

<T.PerspectiveCamera bind:ref={cam} makeDefault fov={42} near={20} far={4000} position={[0, 150, 150]} />
