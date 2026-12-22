<script lang="ts">
	import { T } from '@threlte/core';
	import { onDestroy } from 'svelte';
	import { useAmbience } from '../ambience.svelte.ts';
	import { canvasTexture } from './canvasTexture';

	// Shows the same local time the light follows.
	const ambience = useAmbience();
	const R = 9;
	const minuteAngle = $derived(-((ambience.minutes % 60) / 60) * Math.PI * 2);
	const hourAngle = $derived(-((ambience.minutes % 720) / 720) * Math.PI * 2);

	const face = canvasTexture(256, 256, (g) => {
		g.fillStyle = '#fbf4e4';
		g.fillRect(0, 0, 256, 256);
		g.strokeStyle = '#3a2a20';
		g.lineCap = 'round';
		g.translate(128, 128);
		for (let i = 0; i < 12; i++) {
			g.lineWidth = i % 3 === 0 ? 10 : 5;
			g.beginPath();
			g.moveTo(0, -104);
			g.lineTo(0, i % 3 === 0 ? -84 : -94);
			g.stroke();
			g.rotate(Math.PI / 6);
		}
	});
	onDestroy(() => face.dispose());
</script>

<!-- on the window wall, over the little plant shelf -->
<T.Group position={[-149.5, 122, 112]} rotation.y={Math.PI / 2}>
	<T.Mesh position={[0, 0, 0.8]} rotation.x={Math.PI / 2}>
		<T.CylinderGeometry args={[R + 1.3, R + 1.3, 1.6, 28]} />
		<T.MeshStandardMaterial color="#b9704c" roughness={0.8} />
	</T.Mesh>
	<T.Mesh position={[0, 0, 1.75]}>
		<T.CircleGeometry args={[R, 28]} />
		<T.MeshStandardMaterial map={face} roughness={0.9} />
	</T.Mesh>
	<T.Group position={[0, 0, 2.1]} rotation.z={hourAngle}>
		<T.Mesh position={[0, 2, 0]}>
			<T.BoxGeometry args={[1.2, 5.2, 0.3]} />
			<T.MeshStandardMaterial color="#3a2a20" />
		</T.Mesh>
	</T.Group>
	<T.Group position={[0, 0, 2.5]} rotation.z={minuteAngle}>
		<T.Mesh position={[0, 3, 0]}>
			<T.BoxGeometry args={[0.8, 7.6, 0.3]} />
			<T.MeshStandardMaterial color="#d96b4a" />
		</T.Mesh>
	</T.Group>
</T.Group>
