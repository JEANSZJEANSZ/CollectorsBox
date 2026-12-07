<script lang="ts">
	import { useThrelte } from '@threlte/core';
	import { onMount } from 'svelte';
	import * as THREE from 'three';
	import { DESK_D, DESK_W, DRAG_Y } from './constants';
	import { useInteraction } from './interaction';

	const { camera, canvas } = useThrelte();
	const interaction = useInteraction();
	const ray = new THREE.Raycaster();
	const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -DRAG_Y);
	const hit = new THREE.Vector3();

	let down = { x: 0, y: 0 };
	let began = false;
	let inTrash = false;
	let samples: { t: number; x: number; z: number }[] = [];

	function worldPoint(e: PointerEvent): THREE.Vector3 | null {
		const r = canvas.getBoundingClientRect();
		ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera.current);
		return ray.ray.intersectPlane(plane, hit) ? hit : null;
	}
	function overTrash(e: PointerEvent) {
		const t = interaction.trashScreen;
		return !!t && interaction.trashEnabled && Math.hypot(e.clientX - t.x, e.clientY - t.y) <= t.r;
	}

	onMount(() => {
		const ondown = (e: PointerEvent) => {
			down = { x: e.clientX, y: e.clientY };
			began = false;
			inTrash = false;
			samples = [];
		};
		const onmove = (e: PointerEvent) => {
			const d = interaction.drag;
			if (!d) return;
			if (!began) {
				if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) return;
				began = true;
				d.begin();
			}
			const p = worldPoint(e);
			const nowIn = overTrash(e);
			if (nowIn !== inTrash) {
				inTrash = nowIn;
				d.hoverTrash(nowIn);
			}
			if (!p) return;
			let x = p.x;
			let z = p.z;
			if (!nowIn) {
				x = Math.max(-(DESK_W / 2 - 4), Math.min(DESK_W / 2 - 4, x));
				z = Math.max(-(DESK_D / 2 - 4), Math.min(DESK_D / 2 - 4, z));
			}
			const t = performance.now();
			samples.push({ t, x, z });
			while (samples.length > 2 && t - samples[0].t > 100) samples.shift();
			d.move(x, z);
		};
		const onup = (e: PointerEvent) => {
			const d = interaction.drag;
			if (!d) return;
			let vx = 0;
			let vz = 0;
			if (began && samples.length >= 2) {
				const a = samples[0];
				const b = samples[samples.length - 1];
				const dt = (b.t - a.t) / 1000;
				if (dt > 0.01) {
					vx = (b.x - a.x) / dt;
					vz = (b.z - a.z) / dt;
					const m = Math.hypot(vx, vz);
					if (m > 300) {
						vx = (vx / m) * 300;
						vz = (vz / m) * 300;
					}
				}
			}
			const wasTrash = began && inTrash && e.type !== 'pointercancel';
			if (inTrash) d.hoverTrash(false);
			d.release(vx, vz, wasTrash, began);
			began = false;
			inTrash = false;
		};
		window.addEventListener('pointerdown', ondown, true);
		window.addEventListener('pointermove', onmove);
		window.addEventListener('pointerup', onup);
		window.addEventListener('pointercancel', onup);
		return () => {
			window.removeEventListener('pointerdown', ondown, true);
			window.removeEventListener('pointermove', onmove);
			window.removeEventListener('pointerup', onup);
			window.removeEventListener('pointercancel', onup);
		};
	});
</script>
