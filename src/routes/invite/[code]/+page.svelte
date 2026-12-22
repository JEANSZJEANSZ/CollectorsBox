<script lang="ts">
	import Ticket from '#lib/ui/Ticket.svelte';

	let { data, form } = $props();
</script>

<svelte:head><title>Invite - Collector's Box</title></svelte:head>

<main>
	{#if data.inviterName}
		<Ticket stamp="Admit one">
			{#snippet body()}
				<h1>{data.inviterName} sent you a ticket</h1>
				<p class="lede">Add each other as friends to visit each other's desks. Things you mark "Only me" stay hidden.</p>
			{/snippet}
			{#snippet stub()}
				{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
				<form method="POST" action="?/accept"><button>Add {data.inviterName} as a friend</button></form>
				<a class="quiet" href="/">Not now</a>
			{/snippet}
		</Ticket>
	{:else}
		<Ticket>
			{#snippet body()}
				<h1>This ticket can't be used</h1>
				<p class="lede">The link has expired or someone already used it. Ask your friend to send a new one.</p>
			{/snippet}
			{#snippet stub()}
				<a class="button" href="/">Go to my desk</a>
			{/snippet}
		</Ticket>
	{/if}
</main>

<style>
	:global(html, body) {
		margin: 0;
		background: var(--linen);
	}
	main {
		min-height: 100dvh;
		box-sizing: border-box;
		display: grid;
		place-items: center;
		padding: max(2rem, calc(env(safe-area-inset-top, 0px) + 1rem)) 1.25rem 2rem;
	}
	h1 {
		margin: 0 0 0.8rem;
		font-size: clamp(1.55rem, 7vw, 1.9rem);
		line-height: 1.2;
		font-weight: 700;
		max-width: 16ch;
	}
	.lede {
		margin: 0;
		max-width: 19rem;
		line-height: 1.5;
		color: var(--soft);
	}
	button,
	.button {
		display: flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		width: 100%;
		min-height: 3.1rem;
		padding: 0 1.25rem;
		border: 0;
		border-radius: 0.3rem;
		background: var(--kraft);
		color: var(--ink);
		box-shadow: var(--lift);
		font-family: var(--hand);
		font-weight: 700;
		text-decoration: none;
		cursor: pointer;
	}
	button:focus-visible,
	.button:focus-visible,
	.quiet:focus-visible {
		outline: 3px solid var(--ink);
		outline-offset: 3px;
	}
	.quiet {
		display: block;
		margin-top: 0.8rem;
		text-align: center;
		color: var(--soft);
		font-size: 0.9rem;
	}
	.error {
		margin: 0 0 1rem;
		padding: 0.7rem 0.85rem;
		border-radius: 0.6rem;
		background: #f7e3d6;
		color: #8a3a22;
		font-size: 0.9rem;
	}
</style>
