<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';

	let { onsnap, onskip }: { onsnap: () => void; onskip: () => void } = $props();
</script>

<div class="cap back">
	<div class="card">
		<h2>The back side?</h2>
		<p>Tickets often have printing on the back. Skip it and the back stays plain paper.</p>
		<div class="actions">
			<button class="cap-btn" onclick={onsnap}><Icon name="camera" size={20} />Snap the back too</button>
			<button class="cap-btn quiet" onclick={onskip}>Skip</button>
		</div>
	</div>
</div>

<style>
	.back { align-items: center; justify-content: center; padding: 1.5rem; }
	.card { position: relative; width: min(100%, 21rem); box-sizing: border-box; padding: 2.1rem 1.6rem 1.5rem; border-radius: 0.9rem; background: linear-gradient(var(--band), var(--band)) top / 100% 0.5rem no-repeat, var(--paper); color: var(--ink); text-align: center; transform: rotate(-1deg); box-shadow: 0 14px 30px rgba(0, 0, 0, 0.35); overflow: hidden; }
	h2 { margin: 0 0 0.6rem; font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; }
	p { margin: 0 0 1.4rem; line-height: 1.5; color: var(--soft); }
	.actions { display: grid; gap: 0.4rem; }
</style>
