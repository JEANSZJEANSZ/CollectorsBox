<script lang="ts">
	import { T } from '@threlte/core';
	import { onDestroy } from 'svelte';
	import { WOODS, type Decor } from '#lib/shared/decor';
	import { canvasTexture } from './lowpoly';

	let { wood }: { wood: Decor['wood'] } = $props();

	// A little evening landscape on a cream mount.
	const art = canvasTexture(256, 192, (g) => {
		g.fillStyle = '#fbf4e4';
		g.fillRect(0, 0, 256, 192);
		g.beginPath();
		g.rect(22, 20, 212, 152);
		g.clip();
		g.fillStyle = '#f3cda4';
		g.fillRect(0, 0, 256, 192);
		g.fillStyle = '#fbf0d2';
		g.beginPath();
		g.arc(168, 78, 24, 0, Math.PI * 2);
		g.fill();
		const hill = (color: string, y0: number, cx: number, cy: number, y1: number) => {
			g.fillStyle = color;
			g.beginPath();
			g.moveTo(0, y0);
			g.quadraticCurveTo(cx, cy, 256, y1);
			g.lineTo(256, 192);
			g.lineTo(0, 192);
			g.fill();
		};
		hill('#c98f7c', 118, 90, 50, 122);
		hill('#8a9a76', 112, 190, 168, 98);
		hill('#5f7a63', 160, 110, 112, 172);
	});
	onDestroy(() => art.dispose());
</script>

<T.Group position={[-46, 84, -99]}>
	<T.Mesh position={[0, 0, 0.8]}>
		<T.BoxGeometry args={[30, 23, 1.6]} />
		<T.MeshStandardMaterial color={WOODS[wood].shelf} roughness={0.85} />
	</T.Mesh>
	<T.Mesh position={[0, 0, 1.75]}>
		<T.PlaneGeometry args={[27, 20.25]} />
		<T.MeshStandardMaterial map={art} roughness={0.95} />
	</T.Mesh>
</T.Group>
