<script lang="ts">
	import { T, useThrelte } from '@threlte/core';
	import { onDestroy, untrack } from 'svelte';
	import * as THREE from 'three';
	import type { Arranger } from '#lib/arrange/Arranger.svelte.ts';
	import { useAmbience } from '#lib/scene/ambience.svelte.ts';
	import { newHolder, type Holders } from '#lib/scene/holder';
	import type { Scan, ScanId } from '#lib/shared/scans';
	import { lightScan, scanMaterial } from './material';
	import { loadModel, parcel, type Model } from './model';
	import type { ScanFiles } from './ScanFiles';

	let { id, scan, files, holders, arrange, shadow }: { id: ScanId; scan: Scan; files: ScanFiles; holders: Holders; arrange?: Arranger; shadow: THREE.Texture } = $props();
	const { invalidate } = useThrelte();
	const ambience = useAmbience();

	const holder = untrack(() => newHolder(id));
	const material = scanMaterial();
	/** What it throws on whatever it stands on. */
	const below = new THREE.Mesh(new THREE.PlaneGeometry(), untrack(() => new THREE.MeshBasicMaterial({ map: shadow, color: '#2a1408', transparent: true, depthWrite: false })));
	below.raycast = () => {};
	below.renderOrder = -1;
	untrack(() => {
		holders.set(id, holder);
		arrange?.bodies.set(id, holder.body);
	});
	onDestroy(() => {
		holders.delete(id);
		arrange?.bodies.delete(id);
		arrange?.boxes.delete(id);
		material.dispose();
		below.geometry.dispose();
		below.material.dispose();
	});

	let model = $state.raw<Model | null>(null);
	/** Renaming, or saving under a new id, is no reason to load it again. */
	const file = $derived(files.modelOf(scan.id));
	const height = $derived(scan.height);
	$effect(() => {
		void file;
		const stop = new AbortController();
		let mine: Model | undefined;
		const show = (m: Model) => {
			mine = m;
			model = m;
		};
		loadModel(files, untrack(() => scan.id), stop.signal).then(
			(m) => (stop.signal.aborted ? m.dispose() : show(m)),
			(e) => {
				if (stop.signal.aborted) return;
				// One that can't be had stays in its parcel; it can still be moved, and the room goes on.
				console.error(`${scan.name} failed to load`, e);
				show(parcel(untrack(() => scan.half / scan.height)));
			}
		);
		return () => {
			stop.abort();
			model = null;
			mine?.dispose();
		};
	});

	$effect(() => {
		if (!model) return;
		const { geometry, texture } = model;
		const mesh = new THREE.Mesh(geometry, material);
		mesh.scale.setScalar(height);
		mesh.raycast = () => {}; // taps go to the boxes and keepsakes
		material.map = texture;
		material.needsUpdate = true;
		holder.body.add(mesh);
		const box = geometry.boundingBox!;
		arrange?.boxes.set(id, new THREE.Box3(box.min.clone().multiplyScalar(height), box.max.clone().multiplyScalar(height)));
		// Soft, and a little wider than what stands on it.
		const [w, d] = [box.max.x - box.min.x, box.max.z - box.min.z].map((n) => n * height * 1.9);
		below.geometry.dispose();
		below.geometry = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
		holder.at.add(below);
		holder.shadows.push({ group: id, mesh: below });
		invalidate();
		return () => {
			holder.body.remove(mesh);
			holder.at.remove(below);
			holder.shadows.length = 0;
			arrange?.boxes.delete(id);
			invalidate();
		};
	});

	$effect(() => {
		lightScan(material, ambience.current, model?.texture === null ? '#c79a63' : undefined);
		invalidate();
	});
</script>

<T is={holder.at} dispose={false} />
