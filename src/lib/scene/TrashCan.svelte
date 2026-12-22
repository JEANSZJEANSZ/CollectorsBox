<script lang="ts">
	import { T, useTask, useThrelte } from '@threlte/core';
	import * as THREE from 'three';
	import { onDestroy } from 'svelte';
	import { TRASH_POS } from './constants';
	import { useInteraction } from './interaction';
	import { glowTexture } from './props/surfaces';

	let { hot, onopen }: { hot: boolean; onopen: () => void } = $props();
	const { camera, canvas } = useThrelte();
	const interaction = useInteraction();
	const soft = glowTexture();
	onDestroy(() => soft.dispose());
	const top = new THREE.Vector3();
	const side = new THREE.Vector3();

	function toClient(v: THREE.Vector3, rect: DOMRect) {
		v.project(camera.current);
		return { x: rect.left + (v.x * 0.5 + 0.5) * rect.width, y: rect.top + (-v.y * 0.5 + 0.5) * rect.height };
	}

	// Keep the screen-space drop zone in sync with where the can is drawn.
	useTask(() => {
		const rect = canvas.getBoundingClientRect();
		top.set(TRASH_POS[0], TRASH_POS[1] + 36, TRASH_POS[2]);
		side.set(TRASH_POS[0] + 14, TRASH_POS[1] + 36, TRASH_POS[2]);
		const c = toClient(top, rect);
		const s = toClient(side, rect);
		interaction.trashScreen = { x: c.x, y: c.y, r: Math.max(52, Math.abs(s.x - c.x) * 2.4) };
	});
</script>

<T.Group position={TRASH_POS} scale={hot ? 1.1 : 1} onclick={onopen}>
	<!-- soft shadow where it stands -->
	<T.Mesh position={[0, 0.5, 0]} rotation.x={-Math.PI / 2} raycast={() => {}}>
		<T.PlaneGeometry args={[54, 54]} />
		<T.MeshBasicMaterial map={soft} color="#2a1408" opacity={0.8} transparent depthWrite={false} />
	</T.Mesh>
	<T.Mesh position={[0, 17, 0]} castShadow receiveShadow>
		<T.CylinderGeometry args={[14, 11.5, 34, 14, 1, true]} />
		<T.MeshStandardMaterial color="#c39058" roughness={0.6} side={2} />
	</T.Mesh>
	<T.Mesh position={[0, 0.3, 0]}>
		<T.CylinderGeometry args={[11.5, 11.5, 0.6, 14]} />
		<T.MeshStandardMaterial color="#8a5f38" />
	</T.Mesh>
	<T.Mesh position={[0, 34, 0]} rotation.x={Math.PI / 2}>
		<T.TorusGeometry args={[14, 1, 6, 16]} />
		<T.MeshStandardMaterial color={hot ? '#ffd27a' : '#a87440'} emissive={hot ? '#ffb040' : '#000000'} emissiveIntensity={0.5} />
	</T.Mesh>
</T.Group>
