<script lang="ts">
	import { page } from '$app/state';

	const messages: Record<string, string> = {
		invite_required: 'You need an invite from a friend to join.',
		invite_invalid: 'That invite link has expired or was already used.',
		oauth_failed: "Google sign-in didn't work. Please try again."
	};
	const error = $derived(messages[page.url.searchParams.get('error') ?? ''] ?? null);
</script>

<main>
	<h1>Collector's Box</h1>
	<p>A cozy place for the little things you want to keep.</p>
	{#if error}<p role="alert">{error}</p>{/if}
	<a href="/login/google" data-sveltekit-reload>Continue with Google</a>
</main>
