<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { clearQueue } from '#lib/offline/queue';
	import Icon from '#lib/ui/Icon.svelte';

	let { data } = $props();

	let invite = $state<{ url: string } | null>(null);
	let inviteError = $state<string | null>(null);
	let copied = $state(false);
	let removing = $state<{ id: string; displayName: string } | null>(null);
	const canShare = typeof navigator !== 'undefined' && 'share' in navigator;

	async function makeInvite() {
		inviteError = null;
		copied = false;
		const res = await fetch('/api/invites', { method: 'POST' });
		if (!res.ok) {
			inviteError = "Couldn't make a link. Try again in a moment.";
			return;
		}
		invite = (await res.json()) as { url: string };
	}
	async function copy() {
		if (!invite) return;
		await navigator.clipboard.writeText(invite.url);
		copied = true;
	}
	function share() {
		if (invite) void navigator.share({ title: "Collector's Box", text: 'Come see my desk', url: invite.url }).catch(() => {});
	}
	// Signing out also forgets the cached desk, so the next person on this device never sees it offline.
	async function logout(e: SubmitEvent) {
		e.preventDefault();
		const form = e.currentTarget as HTMLFormElement;
		if ('caches' in window) {
			for (const name of ['cb-pages', 'cb-api', 'cb-own-images']) await caches.delete(name);
		}
		await clearQueue();
		form.submit();
	}
	async function remove() {
		if (!removing) return;
		await fetch(`/api/friends/${removing.id}`, { method: 'DELETE' });
		removing = null;
		await invalidateAll();
	}
</script>

<svelte:head><title>Friends - Collector's Box</title></svelte:head>

<main>
	<header>
		<a class="round" href="/" aria-label="Back to my desk"><Icon name="arrow-left" /></a>
		<h1>Friends</h1>
	</header>

	{#if data.friends.length === 0}
		<p class="empty">No friends here yet. Send someone an invite link to share your desk.</p>
	{:else}
		<ul>
			{#each data.friends as f (f.id)}
				<li>
					<a class="who" href="/u/{f.id}">
						{#if f.avatarUrl}
							<img src={f.avatarUrl} alt="" referrerpolicy="no-referrer" />
						{:else}
							<span class="initial" aria-hidden="true">{f.displayName.slice(0, 1).toUpperCase()}</span>
						{/if}
						<span class="text"><strong>{f.displayName}</strong><small>{f.streak} day streak</small></span>
					</a>
					<button class="ghost" onclick={() => (removing = f)}>Remove friend</button>
				</li>
			{/each}
		</ul>
	{/if}

	<section>
		<button class="primary" onclick={makeInvite}>Invite a friend</button>
		{#if inviteError}<p role="alert">{inviteError}</p>{/if}
		{#if invite}
			<div class="link">
				<input readonly value={invite.url} aria-label="Invite link" onfocus={(e) => e.currentTarget.select()} />
				<button class="round" onclick={copy} aria-label="Copy link"><Icon name="copy" /></button>
				{#if canShare}<button class="round" onclick={share} aria-label="Share link"><Icon name="share" /></button>{/if}
			</div>
			<small>{copied ? 'Link copied.' : 'The link works once and lasts 7 days.'}</small>
		{/if}
	</section>
	<form method="POST" action="/logout" onsubmit={logout}><button class="ghost">Log out</button></form>
</main>

{#if removing}
	<div class="overlay" role="dialog" aria-label="Remove friend">
		<div class="sheet">
			<p>Remove {removing.displayName}? You'll stop seeing each other's desks.</p>
			<div class="row">
				<button class="primary" onclick={remove}>Remove</button>
				<button class="ghost" onclick={() => (removing = null)}>Keep</button>
			</div>
		</div>
	</div>
{/if}

<style>
	:global(body) { background: #efe0c8; color: #3a2a20; }
	main { max-width: 32rem; margin: 0 auto; padding: 1rem 1.25rem 3rem; display: grid; gap: 1.25rem; font-family: ui-rounded, 'Segoe UI', system-ui, sans-serif; }
	header { display: flex; align-items: center; gap: 0.75rem; }
	h1 { margin: 0; font-size: 1.4rem; }
	ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
	li { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; background: #fbf4e4; border-radius: 1rem; padding: 0.6rem 0.8rem; }
	.who { display: flex; align-items: center; gap: 0.75rem; color: inherit; text-decoration: none; min-width: 0; }
	.text { display: grid; }
	small { opacity: 0.7; }
	img, .initial { width: 2.5rem; height: 2.5rem; border-radius: 999px; object-fit: cover; flex: none; }
	.initial { display: grid; place-items: center; background: #d96b4a; color: #fff; font-weight: 700; }
	.empty { opacity: 0.85; }
	section { display: grid; gap: 0.6rem; justify-items: start; }
	.link { display: flex; gap: 0.4rem; width: 100%; }
	input { flex: 1; min-width: 0; font: inherit; padding: 0.5rem 0.7rem; border-radius: 0.6rem; border: 1px solid #b8a68a; background: #fbf4e4; color: inherit; }
	button { font: inherit; cursor: pointer; }
	.primary { padding: 0.6rem 1.2rem; border-radius: 999px; border: 0; background: #d96b4a; color: #fff; font-weight: 700; }
	.ghost { padding: 0.4rem 0.9rem; border-radius: 999px; border: 1px solid #b8a68a; background: transparent; color: inherit; white-space: nowrap; }
	.round { border: 0; width: 2.5rem; height: 2.5rem; display: grid; place-items: center; border-radius: 999px; background: #fbf4e4; color: inherit; text-decoration: none; flex: none; }
	.overlay { position: fixed; inset: 0; display: grid; place-items: center; background: rgba(43, 31, 22, 0.55); padding: 1rem; }
	.sheet { background: #fbf4e4; border-radius: 1.25rem; padding: 1.25rem; max-width: 24rem; display: grid; gap: 1rem; }
	.sheet p { margin: 0; }
	.row { display: flex; gap: 0.6rem; }
</style>
