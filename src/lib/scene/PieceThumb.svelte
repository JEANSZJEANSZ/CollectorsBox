<script lang="ts">
	import sheet from './room/thumbs.webp?url';
	import info from './room/thumbs.json';

	// A small picture of something in the room, rendered with it in Blender. Only decoration: the name stands beside it.
	let { id }: { id: string } = $props();
	const i = $derived(info.ids.indexOf(id));
	const place = $derived(`${((i % info.columns) / (info.columns - 1)) * 100}% ${(Math.floor(i / info.columns) / Math.max(1, info.rows - 1)) * 100}%`);
</script>

{#if i >= 0}
	<span class="thumb" aria-hidden="true" style:background-image="url({sheet})" style:background-size="{info.columns * 100}% {info.rows * 100}%" style:background-position={place}></span>
{/if}

<style>
	.thumb { display: block; flex: none; width: var(--thumb, 3rem); height: var(--thumb, 3rem); }
</style>
