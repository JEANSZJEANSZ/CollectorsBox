<script lang="ts">
	import { T } from '@threlte/core';
	import { useAmbience } from './ambience.svelte.ts';

	const ambience = useAmbience();
</script>

<T.Mesh position={[-95, 70, -99.5]}>
	<T.PlaneGeometry args={[46, 56]} />
	<T.MeshBasicMaterial color={ambience.current.skyTop} />
</T.Mesh>
<T.Mesh position={[-95, 70, -99.3]}>
	<T.BoxGeometry args={[2, 56, 0.8]} />
	<T.MeshStandardMaterial color="#d9c4a0" />
</T.Mesh>
<T.Mesh position={[-95, 70, -99.3]}>
	<T.BoxGeometry args={[46, 2, 0.8]} />
	<T.MeshStandardMaterial color="#d9c4a0" />
</T.Mesh>
