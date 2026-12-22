<script lang="ts">
	import type { Decor } from '#lib/shared/decor';

	let { decor, onchange, onclose }: { decor: Decor; onchange: (decor: Decor) => void; onclose: () => void } = $props();
</script>
