<script lang="ts">
	import type { Snippet } from 'svelte';

	let { body, stub, stamp }: { body: Snippet; stub: Snippet; stamp?: string } = $props();
</script>

<!-- A paper admission ticket: body above a perforated tear line, stub below. -->
<article class="ticket">
	<div class="body">
		{@render body()}
		{#if stamp}<span class="stamp" aria-hidden="true">{stamp}</span>{/if}
	</div>
	<div class="tear" aria-hidden="true"></div>
	<div class="stub">
		{@render stub()}
	</div>
</article>

<style>
	.ticket {
		--paper: #fbf4e4;
		--band: #f0c987;
		--notch: 0.9rem;
		position: relative;
		width: min(100%, 22.5rem);
		filter: drop-shadow(0 1px 0 rgba(58, 42, 32, 0.08)) drop-shadow(0 14px 22px rgba(74, 46, 26, 0.18));
		transform: rotate(-1.5deg);
		animation: settle 700ms cubic-bezier(0.2, 0.9, 0.25, 1.15) both;
	}
	.body,
	.stub {
		position: relative;
		background: var(--paper);
	}
	.body {
		padding: 2.25rem 1.75rem 1.75rem;
		border-radius: 0.9rem 0.9rem 0 0;
		/* a thin printed band along the top edge, like a real ticket */
		background:
			linear-gradient(var(--band), var(--band)) top / 100% 0.55rem no-repeat,
			var(--paper);
		overflow: hidden;
	}
	.stub {
		padding: 1.4rem 1.75rem 1.6rem;
		border-radius: 0 0 0.9rem 0.9rem;
	}
	/* Perforation: round notches cut from both edges with a dotted line between them. */
	.tear {
		height: calc(var(--notch) * 2);
		background:
			radial-gradient(circle at 0 50%, transparent var(--notch), var(--paper) calc(var(--notch) + 0.5px)) left / 51% 100% no-repeat,
			radial-gradient(circle at 100% 50%, transparent var(--notch), var(--paper) calc(var(--notch) + 0.5px)) right / 51% 100% no-repeat;
		position: relative;
		margin: -1px 0;
		z-index: 1;
	}
	.tear::after {
		content: '';
		position: absolute;
		left: calc(var(--notch) + 0.6rem);
		right: calc(var(--notch) + 0.6rem);
		top: 50%;
		border-top: 2px dotted rgba(58, 42, 32, 0.28);
	}
	.stamp {
		position: absolute;
		right: 1rem;
		top: 1.3rem;
		padding: 0.25rem 0.6rem;
		border: 2px solid currentColor;
		border-radius: 0.4rem;
		color: rgba(217, 107, 74, 0.72);
		font-weight: 800;
		font-size: 0.85rem;
		transform: rotate(8deg);
		pointer-events: none;
	}
	@keyframes settle {
		from {
			opacity: 0;
			transform: translateY(-1.25rem) rotate(4deg);
		}
		to {
			opacity: 1;
			transform: translateY(0) rotate(-1.5deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ticket {
			animation: none;
		}
	}
</style>
