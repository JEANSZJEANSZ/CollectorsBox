<script lang="ts">
	import { useRapier } from '@threlte/rapier';

	// The world is in centimetres, so tell Rapier that one "length unit" is 100 of ours.
	const { world } = useRapier();
	world.integrationParameters.lengthUnit = 100;
</script>
