<script lang="ts">
	import { useTask, useThrelte } from '@threlte/core';
	import { onDestroy, untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import * as THREE from 'three';
	import type { ItemDTO, Vec3 } from '#lib/shared/types';
	import { OPEN_BOX_POS } from './constants';
	import type { DeskStore } from './desk.svelte';
	import { buildItemGeometry, buildItemMaterials } from './itemAssets';
	import { BOX_H, boxSlot, keepsakeDrop, MAX_STEP, SAVE_MOMENT_SECONDS, sparkleProgress } from './slots';

	let { store }: { store: DeskStore } = $props();
	const { scene } = useThrelte();

	const SPARKLES = 16;
	const COLORS = ['#ffd27a', '#ffb35c', '#ff8f6b', '#fff0c2'];
	/** Longest side of the falling keepsake, cm: big enough to recognise, small enough to fit the box. */
	const KEEPSAKE_CM = 13;

	let stop: (() => void) | null = null;

	/** Builds everything for one save; the returned object exists only while it plays. */
	function build(item: ItemDTO, box: Vec3) {
		const group = new THREE.Group();
		group.position.set(...box);

		const geometry = buildItemGeometry(item);
		const assets = buildItemMaterials({ frontUrl: item.thumbUrl, backUrl: null });
		const keepsake = new THREE.Mesh(geometry, assets.materials);
		const size = KEEPSAKE_CM / (Math.max(item.widthMm, item.heightMm) / 10);

		const gem = new THREE.OctahedronGeometry(1, 0);
		const glow = new THREE.MeshBasicMaterial();
		const sparkles = new THREE.InstancedMesh(gem, glow, SPARKLES);
		sparkles.frustumCulled = false;
		const flights = Array.from({ length: SPARKLES }, (_, i) => {
			sparkles.setColorAt(i, new THREE.Color(COLORS[i % COLORS.length]));
			const angle = ((i + Math.random() * 0.7) / SPARKLES) * Math.PI * 2;
			const out = 9 + Math.random() * 9;
			return {
				x: Math.cos(angle) * out,
				y: 10 + Math.random() * 12,
				z: 11 + Math.sin(angle) * out * 0.6, // lean toward the viewer, clear of the shelf above
				size: 1.3 + Math.random() * 1.1,
				spin: 4 + Math.random() * 5
			};
		});
		group.add(keepsake, sparkles);

		const m = new THREE.Object3D();
		return {
			group,
			pose(t: number) {
				const { k, scale } = keepsakeDrop(t);
				keepsake.visible = k < 1;
				// From above and in front, so it clears the shelf overhead, to the inside of the box.
				keepsake.position.set(0, (1 - k) * 28, (1 - k) * 22);
				keepsake.rotation.set(0.75, 0, 0.25 * Math.sin(k * 5));
				keepsake.scale.setScalar(Math.max(0.001, size * scale));

				const p = sparkleProgress(t);
				const spread = 1 - (1 - p) ** 3;
				sparkles.visible = p < 1;
				flights.forEach((f, i) => {
					m.position.set(f.x * spread, BOX_H / 2 + 2 + f.y * spread - 9 * p * p, f.z * spread);
					m.rotation.set(f.spin * p, f.spin * p * 0.7, 0);
					m.scale.setScalar(p === 0 ? 0 : f.size * Math.min(1, p * 6) * (1 - p ** 3));
					m.updateMatrix();
					sparkles.setMatrixAt(i, m.matrix);
				});
				sparkles.instanceMatrix.needsUpdate = true;
			},
			dispose() {
				geometry.dispose();
				assets.dispose();
				gem.dispose();
				glow.dispose();
				sparkles.dispose();
			}
		};
	}

	let time = 0;
	let playing: ReturnType<typeof build> | null = null;
	const task = useTask(
		(dt) => {
			time += Math.min(dt, MAX_STEP);
			playing?.pose(time);
			if (time >= SAVE_MOMENT_SECONDS) stop?.();
		},
		{ autoStart: false }
	);

	$effect(() => {
		const now = store.celebration;
		if (now) untrack(() => play(now.item, now.n));
	});

	function play(item: ItemDTO, n: number) {
		stop?.();
		if (prefersReducedMotion.current) return store.endCelebration(n);
		const box: Vec3 =
			store.openMonth === item.monthKey
				? [OPEN_BOX_POS[0], OPEN_BOX_POS[1] + BOX_H / 2, OPEN_BOX_POS[2]]
				: boxSlot(Number(item.monthKey.slice(5)) - 1);
		const show = build(item, box);
		playing = show;
		time = 0;
		show.pose(0);
		scene.add(show.group);
		task.start();
		stop = () => {
			stop = null;
			playing = null;
			task.stop();
			scene.remove(show.group);
			show.dispose();
			store.endCelebration(n);
		};
	}
	onDestroy(() => stop?.());
</script>
