<script lang="ts">
	import { page } from '$app/state';
	import GoogleMark from '#lib/ui/GoogleMark.svelte';
	import Ticket from '#lib/ui/Ticket.svelte';

	const messages: Record<string, string> = {
		invite_required: 'This desk is invite-only. Ask a friend who uses it to send you their invite link, then open it here.',
		invite_invalid: 'That invite link has expired or was already used. Ask your friend for a new one.',
		oauth_failed: "Google didn't finish signing you in. Try again."
	};
	const error = $derived(messages[page.url.searchParams.get('error') ?? ''] ?? null);
</script>

<svelte:head><title>Sign in - Collector's Box</title></svelte:head>

<main>
	<Ticket stamp="Admit one">
		{#snippet body()}
			<h1>Collector's<br />Box</h1>
			<p class="lede">Ticket stubs, receipts, a leaf from a walk. Snap them, and keep them on a little desk of your own.</p>
		{/snippet}
		{#snippet stub()}
			{#if error}<p class="error" role="alert">{error}</p>{/if}
			<a class="google" href="/login/google" data-sveltekit-reload>
				<span class="mark"><GoogleMark /></span>
				Continue with Google
			</a>
			{#if !error}<p class="fine">New here? You'll need an invite link from a friend.</p>{/if}
		{/snippet}
	</Ticket>
</main>

<style>
	:global(html, body) {
		margin: 0;
		background: #efe0c8;
	}
	main {
		min-height: 100dvh;
		box-sizing: border-box;
		display: grid;
		place-items: center;
		padding: 2rem 1.25rem;
		color: #3a2a20;
		font-family: ui-rounded, 'SF Pro Rounded', 'Segoe UI Variable Display', 'Segoe UI', system-ui, sans-serif;
		/* faint wood-grain wash so the ticket sits on something */
		background:
			radial-gradient(120% 70% at 50% 0%, #f6ead6 0%, transparent 60%),
			repeating-linear-gradient(92deg, rgba(120, 84, 52, 0.035) 0 2px, transparent 2px 9px),
			#efe0c8;
	}
	h1 {
		margin: 0 0 0.9rem;
		font-size: clamp(2.6rem, 11vw, 3.25rem);
		line-height: 0.95;
		font-weight: 800;
		letter-spacing: -0.03em;
	}
	.lede {
		margin: 0;
		max-width: 19rem;
		font-size: 1.02rem;
		line-height: 1.5;
		color: #5b4636;
	}
	.google {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.7rem;
		min-height: 3.1rem;
		padding: 0 1.25rem;
		border-radius: 999px;
		background: #3b2a20;
		color: #fbf4e4;
		font-weight: 700;
		font-size: 1rem;
		text-decoration: none;
		transition: transform 120ms ease, background-color 120ms ease;
	}
	.google:hover {
		background: #2c1f17;
	}
	.google:active {
		transform: translateY(1px);
	}
	.google:focus-visible {
		outline: 3px solid #d96b4a;
		outline-offset: 3px;
	}
	.mark {
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 999px;
		background: #fff;
	}
	.fine {
		margin: 0.9rem 0 0;
		font-size: 0.85rem;
		text-align: center;
		color: #7a6553;
	}
	.error {
		margin: 0 0 1rem;
		padding: 0.7rem 0.85rem;
		border-radius: 0.6rem;
		background: #f7e3d6;
		color: #8a3a22;
		font-size: 0.9rem;
		line-height: 1.4;
	}
</style>
