<script lang="ts">
	let { onsnap, onskip }: { onsnap: () => void; onskip: () => void } = $props();
</script>

<div class="back">
	<h2>The back side?</h2>
	<p>Tickets often have printing on the back. Skip it and the back stays plain paper.</p>
	<button onclick={onsnap}>Snap the back too</button>
	<button class="ghost" onclick={onskip}>Skip</button>
</div>

<style>
	.back { position: fixed; inset: 0; background: #1d1612; color: #f3ead8; display: grid; place-content: center; text-align: center; gap: 1rem; padding: 2rem; z-index: 50; }
	.ghost { background: none; border: none; color: inherit; font-size: 1rem; }
</style>
