<script lang="ts">
	import { onDestroy } from 'svelte';
	import type { Arranger } from '#lib/arrange/Arranger.svelte.ts';
	import type { Holders } from '#lib/scene/holder';
	import { SCAN_IDS, type Scans } from '#lib/shared/scans';
	import type { ScanFiles } from './ScanFiles';
	import ScanPiece from './ScanPiece.svelte';
	import { roundShadow } from './material';

	// The scanned things in the room. Each joins the pieces that can be moved while it exists.
	let { scans, files, holders, arrange }: { scans: Scans; files: ScanFiles; holders: Holders; arrange?: Arranger } = $props();
	const shadow = roundShadow();
	onDestroy(() => shadow.dispose());
</script>

{#each SCAN_IDS as id (id)}
	{@const scan = scans[id]}
	{#if scan}<ScanPiece {id} {scan} {files} {holders} {arrange} {shadow} />{/if}
{/each}
