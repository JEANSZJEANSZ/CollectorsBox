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
	import { axes, LIMITS, type Look } from './look.svelte.ts';
	import { askForTilt, createTilt } from './tilt';
	import { blendShots, deskShot, roomShot, wallShot, type Shot, type View } from './view';

	let { view, look, cover, paint, arrange }: { view: View; look: Look; /** Pixels at the bottom hidden by a panel. */ cover: number; paint?: PaintView; arrange?: Arranger } = $props();
	const { size } = useThrelte();
	const interaction = useInteraction();
	const TARGET = new THREE.Vector3();
	const TO = new THREE.Vector3();
	/** Room on screen for the buttons at the top and bottom, while the whole studio is shown. */
	const TOP = 64;
	const BOTTOM = 124;

	/** A wall being painted comes before the room or the desk. 'close' is the desk, seen above the panel. */
	const place = $derived(paint?.facing ?? (arrange?.on ? (arrange.near ? 'close' : 'room') : view));
	/** The view holds still under a roller. */
	const painting = $derived(!!paint?.facing);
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
	/** Following the way the phone is held, on top of `look`. */
	let yaw = 0;
	let pitch = 0;
	let yawTarget = 0;
	let pitchTarget = 0;
	/** How many centimetres one pixel is in the middle of the picture, before zooming. */
	let cm = 0.4;

	/** Arranging needs both hands for the furniture, so there the camera stays where it is put. */
	const stays = $derived(!!arrange?.on);
	$effect(() => {
		look.limits = place === 'desk' || place === 'close' ? LIMITS.desk : LIMITS.room;
		look.home();
	});
	$effect(() => {
		if (!stays) untrack(() => look.release(true));
	});

	const looks = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === 'CANVAS' || 'look' in t.dataset);
	/** From the middle of the free part of the screen, up being positive. */
	const middle = (x: number, y: number): [number, number] => {
		const { width, height } = size.current;
		return [x - width / 2, height / 2 - (now ? ((bottom - TOP) / 2) * now.lift : 0) - y];
	};

	onMount(() => {
		const fingers = new Map<number, { x: number; y: number; from: [number, number] }>();
		/** The mouse button that slides instead of turning. */
		let sliding = false;
		/** Too far or too many fingers for a tap. */
		let moved = 0;
		let wheeling: ReturnType<typeof setTimeout> | undefined;
		const mine = () => !painting && !interaction.pressed && !interaction.drag;
		const spread = () => {
			const [a, b] = [...fingers.values()];
			return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, far: Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)) };
		};

		const ondown = (e: PointerEvent) => {
			if (e.isPrimary) {
				fingers.clear(); // a lift may have been missed
				moved = 0;
			}
			if (!looks(e.target)) return;
			clearTimeout(wheeling);
			fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, from: [e.clientX, e.clientY] });
			sliding = e.pointerType === 'mouse' && (e.button === 2 || e.button === 1 || e.shiftKey);
			if (fingers.size > 1) moved = Infinity;
		};
		const onmove = (e: PointerEvent) => {
			const finger = fingers.get(e.pointerId);
			if (!finger) return;
			const [dx, dy] = [e.clientX - finger.x, e.clientY - finger.y];
			const two = fingers.size === 2;
			const before = two ? spread() : null;
			finger.x = e.clientX;
			finger.y = e.clientY;
			moved = Math.max(moved, Math.hypot(e.clientX - finger.from[0], e.clientY - finger.from[1]));
			if (!mine() || fingers.size > 2) return;
			if (before) {
				const after = spread();
				look.slide(after.x - before.x, after.y - before.y, cm);
				look.zoom(after.far / before.far, ...middle(after.x, after.y), cm);
			} else if (look.busy) return;
			else if (sliding) look.slide(dx, dy, cm);
			else if (now) look.turn(dx, dy, now.shot, Math.min(size.current.width, size.current.height));
		};
		const onup = (e: PointerEvent) => {
			if (fingers.delete(e.pointerId) && fingers.size === 0) look.release(!stays);
		};
		const onwheel = (e: WheelEvent) => {
			// Shift turns the chosen piece instead.
			if (!looks(e.target) || !mine() || (stays && e.shiftKey) || !e.deltaY) return;
			e.preventDefault();
			// Pinching on a touchpad arrives as small steps with Ctrl.
			const pixels = e.deltaY * (e.deltaMode === 1 ? 33 : 1) * (e.ctrlKey ? 6 : 1);
			look.zoom(Math.exp(THREE.MathUtils.clamp(-pixels, -240, 240) * 0.0016), ...middle(e.clientX, e.clientY), cm, true);
			clearTimeout(wheeling);
			wheeling = setTimeout(() => look.release(!stays), 220);
		};
		const onkey = (e: KeyboardEvent) => {
			if (e.ctrlKey || e.metaKey || e.altKey || painting || (e.target instanceof HTMLElement && e.target.matches('input, textarea, select')) || document.querySelector('.overlay')) return;
			if (e.key === '+' || e.key === '=') look.zoom(1.35, 0, 0, cm, true);
			else if (e.key === '-') look.zoom(1 / 1.35, 0, 0, cm, true);
			else if (e.key === '0') return look.home();
			else return;
			look.release(!stays);
		};
		// The end of a look round isn't a tap on whatever is under the finger.
		const swallow = (e: MouseEvent) => {
			if (moved > 10 && e.detail > 0 && looks(e.target)) e.stopPropagation();
		};
		const onmenu = (e: MouseEvent) => {
			if (looks(e.target)) e.preventDefault();
		};
		const tilt = createTilt();
		const onorient = (e: DeviceOrientationEvent) => {
			if (prefersReducedMotion.current || e.gamma == null || e.beta == null) return;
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
		window.addEventListener('wheel', onwheel, { passive: false });
		window.addEventListener('keydown', onkey);
		window.addEventListener('contextmenu', onmenu);
		window.addEventListener('click', swallow, true);
		window.addEventListener('deviceorientation', onorient);
		document.addEventListener('visibilitychange', onvisible);
		window.addEventListener('click', ontap);
		return () => {
			alive = false;
			clearTimeout(wheeling);
			document.removeEventListener('visibilitychange', onvisible);
			window.removeEventListener('click', ontap);
			window.removeEventListener('pointerdown', ondown);
			window.removeEventListener('pointermove', onmove);
			window.removeEventListener('pointerup', onup);
			window.removeEventListener('pointercancel', onup);
			window.removeEventListener('wheel', onwheel);
			window.removeEventListener('keydown', onkey);
			window.removeEventListener('contextmenu', onmenu);
			window.removeEventListener('click', swallow, true);
			window.removeEventListener('deviceorientation', onorient);
		};
	});

	useTask((dt) => {
		if (!cam) return;
		const calm = prefersReducedMotion.current;
		look.step(dt, calm);
		const { at } = look;
		// The phone's tilt doesn't shake the camera under a roller or a piece, and less so up close.
		const still = painting || stays;
		const k = still && calm ? 1 : 1 - Math.exp(-dt * 6);
		yaw += ((still ? 0 : yawTarget * at.inv) - yaw) * k;
		pitch += ((still ? 0 : pitchTarget * at.inv) - pitch) * k;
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
		const el = shot.elevation + at.pitch + pitch;
		const az = shot.azimuth + at.yaw + yaw;
		const { back, right, up } = axes(az, el);
		TARGET.fromArray(shot.target).addScaledVector(TO.fromArray(right), at.a).addScaledVector(TO.fromArray(up), at.b);
		cam.position.copy(TARGET).addScaledVector(TO.fromArray(back), shot.distance);
		cam.aspect = aspect;
		cam.fov = shot.fov;
		// Zooming like a lens instead of stepping closer: the camera can't end up inside a plant.
		cam.zoom = 1 / at.inv;
		cam.lookAt(TARGET);
		cm = (2 * shot.distance * Math.tan(THREE.MathUtils.degToRad(shot.fov / 2))) / height;
		// Centre the room or the wall in the free space between the buttons.
		const shift = ((bottom - TOP) / 2) * lift;
		if (shift > 0.5) cam.setViewOffset(width, height, 0, shift, width, height);
		else cam.clearViewOffset();
		cam.updateProjectionMatrix();
	});
</script>

<T.PerspectiveCamera bind:ref={cam} makeDefault fov={42} near={20} far={4000} position={[0, 150, 150]} />
