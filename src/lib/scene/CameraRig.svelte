<script lang="ts">
	import { T, useTask, useThrelte } from '@threlte/core';
	import { onMount, untrack } from 'svelte';
	import { cubicInOut } from 'svelte/easing';
	import { prefersReducedMotion, Tween } from 'svelte/motion';
	import * as THREE from 'three';
	import { useInteraction } from './interaction';
	import { askForTilt, createTilt, MAX_PITCH, MAX_YAW } from './tilt';
	import { blendShots, deskShot, roomShot, type View } from './view';

	let { view, cover }: { view: View; /** Pixels at the bottom hidden by a panel. */ cover: number } = $props();
	const { size } = useThrelte();
	const interaction = useInteraction();
	const TARGET = new THREE.Vector3();
	/** Room on screen for the buttons at the top and bottom, while the whole studio is shown. */
	const TOP = 64;
	const BOTTOM = 124;

	/** 0 = the whole room, 1 = at the desk. */
	const glide = new Tween(untrack(() => (view === 'desk' ? 1 : 0)), { duration: 1500, easing: cubicInOut });
	$effect(() => {
		void glide.set(view === 'desk' ? 1 : 0, prefersReducedMotion.current ? { duration: 0 } : undefined);
	});
	let bottom = BOTTOM;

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
			if (!drag || interaction.pressed || interaction.drag) return;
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
		const k = 1 - Math.exp(-dt * 6);
		yaw += (yawTarget - yaw) * k;
		pitch += (pitchTarget - pitch) * k;
		const { width, height } = size.current;
		const aspect = width / Math.max(1, height);
		bottom += (Math.max(cover + 12, BOTTOM) - bottom) * k;
		const away = 1 - glide.current;
		const free = Math.max(0.3, (height - TOP - bottom) / height);
		const shot = blendShots(roomShot(aspect, free), deskShot(aspect), glide.current);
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
		// Centre the room in the free space between the buttons.
		const shift = ((bottom - TOP) / 2) * away;
		if (shift > 0.5) cam.setViewOffset(width, height, 0, shift, width, height);
		else cam.clearViewOffset();
		cam.updateProjectionMatrix();
	});
</script>

<T.PerspectiveCamera bind:ref={cam} makeDefault fov={42} near={20} far={4000} position={[0, 150, 150]} />
