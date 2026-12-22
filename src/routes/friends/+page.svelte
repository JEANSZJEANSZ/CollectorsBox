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
		<a class="patch" href="/" aria-label="Back to my desk"><Icon name="arrow-left" /></a>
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
					<button class="btn plain" onclick={() => (removing = f)}>Remove friend</button>
				</li>
			{/each}
		</ul>
	{/if}

	<section>
		<button class="btn" onclick={makeInvite}>Invite a friend</button>
		{#if inviteError}<p role="alert">{inviteError}</p>{/if}
		{#if invite}
			<div class="link">
				<input readonly value={invite.url} aria-label="Invite link" onfocus={(e) => e.currentTarget.select()} />
				<button class="patch" onclick={copy} aria-label="Copy link"><Icon name="copy" /></button>
				{#if canShare}<button class="patch" onclick={share} aria-label="Share link"><Icon name="share" /></button>{/if}
			</div>
			<small>{copied ? 'Link copied.' : 'The link works once and lasts 7 days.'}</small>
		{/if}
	</section>
	<form method="POST" action="/logout" onsubmit={logout}><button class="btn plain">Log out</button></form>
</main>

{#if removing}
	<div class="overlay" role="dialog" aria-label="Remove friend">
		<div class="sheet hem whole">
			<p>Remove {removing.displayName}? You'll stop seeing each other's desks.</p>
			<div class="row">
				<button class="btn" onclick={remove}>Remove</button>
				<button class="btn plain" onclick={() => (removing = null)}>Keep</button>
			</div>
		</div>
	</div>
{/if}

<style>
	:global(body) { background: var(--linen); }
	main { max-width: 32rem; margin: 0 auto; padding: max(1rem, env(safe-area-inset-top, 0px)) 1.25rem 3rem; display: grid; gap: 1.25rem; }
	header { display: flex; align-items: center; gap: 0.75rem; }
	h1 { margin: 0; font-size: 1.4rem; }
	ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
	li { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; background: var(--slip); border-radius: 0.3rem; padding: 0.7rem 0.8rem; box-shadow: 0 1px 3px rgba(50, 26, 10, 0.3); }
	.who { display: flex; align-items: center; gap: 0.75rem; color: inherit; text-decoration: none; min-width: 0; }
	.text { display: grid; }
	small { color: var(--soft); }
	img, .initial { width: 2.5rem; height: 2.5rem; border-radius: 999px; object-fit: cover; flex: none; }
	.initial { display: grid; place-items: center; background: var(--kraft); font: 700 1.1rem var(--hand); }
	.text strong { font-family: var(--hand); overflow-wrap: anywhere; }
	li .btn { font-size: 0.85rem; padding: 0 0.7rem; box-shadow: none; background: none; border: 1.5px dashed #b08a5c; }
	.empty { opacity: 0.85; }
	section { display: grid; gap: 0.6rem; justify-items: start; }
	.link { display: flex; gap: 0.4rem; width: 100%; }
	input { flex: 1; min-width: 0; padding: 0.5rem 0.7rem; }
	.overlay { position: fixed; inset: 0; display: grid; place-items: center; background: rgba(43, 31, 22, 0.55); padding: 1rem; }
	.sheet { padding: 1.6rem; max-width: 24rem; display: grid; gap: 1rem; }
	.sheet p { margin: 0; }
	.row { display: flex; gap: 0.6rem; }
</style>
