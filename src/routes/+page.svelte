<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';
	import SoundButton from '#lib/sound/SoundButton.svelte';
	import { browser, dev } from '$app/env';
	import { onMount, untrack } from 'svelte';
	import CaptureFlow from '#lib/capture/ui/CaptureFlow.svelte';
	import { failedItems, startQueueSync, type QueuedItem } from '#lib/offline/queue';
	import UploadIssues from '#lib/offline/UploadIssues.svelte';
	import { Arranger } from '#lib/arrange/Arranger.svelte.ts';
	import { PaintSession } from '#lib/paint/PaintSession.svelte.ts';
	import { ScanFiles } from '#lib/scan/ScanFiles';
	import DecorPanel from '#lib/scene/DecorPanel.svelte';
	import { DeskStore } from '#lib/scene/desk.svelte.ts';
	import InspectView from '#lib/scene/InspectView.svelte';
	import { createLayoutSaver } from '#lib/scene/layoutSaver';
	import TrashPanel from '#lib/scene/TrashPanel.svelte';
	import type { View } from '#lib/scene/view';
	import YearSwitcher from '#lib/scene/YearSwitcher.svelte';
	import type { ItemDTO } from '#lib/shared/types';

	let { data } = $props();

	const store = new DeskStore(untrack(() => data.items), { readOnly: false });
	const saver = createLayoutSaver({ drain: () => store.pendingUpdates() });
	let streak = $state(untrack(() => data.streak));

	let decor = $state.raw(untrack(() => data.decor));
	const paint = browser ? untrack(() => new PaintSession(data.userId, data.decor.paint)) : undefined;
	const scans = untrack(() => new ScanFiles(data.userId));
	const arrange = new Arranger(
		() => decor,
		(d) => (decor = d)
	);
	let decorating = $state(false);
	let panelHeight = $state(0);
	let view = $state<View>('room');
	/** Where to go back to when decorating ends. */
	let viewBefore: View = 'room';
	function decorate() {
		viewBefore = view;
		view = 'room'; // everything that can change is in sight
		decorating = true;
	}

	let capturing = $state(false);
	let inspecting = $state<ItemDTO | null>(null);
	let trashOpen = $state(false);
	/** Keepsakes the server turned down; they only exist on this device. */
	let rejected = $state.raw<QueuedItem[]>([]);
	let issuesOpen = $state(false);
	let toast = $state<{ message: string; undo?: () => void } | null>(null);
	let toastTimer: ReturnType<typeof setTimeout> | undefined;

	function say(message: string, undo?: () => void, ms = 4000) {
		clearTimeout(toastTimer);
		toast = { message, undo };
		toastTimer = setTimeout(() => (toast = null), ms);
	}

	async function refreshItems() {
		const res = await fetch('/api/items');
		if (!res.ok) return;
		const { items } = (await res.json()) as { items: ItemDTO[] };
		const known = new Set(store.items.map((i) => i.id));
		const fresh = items.filter((i) => !known.has(i.id));
		if (fresh.length) store.items = [...store.items, ...fresh];
	}
	async function refreshStreak() {
		const res = await fetch('/api/me');
		if (res.ok) streak = ((await res.json()) as { streak: { current: number; longest: number } }).streak;
	}

	onMount(() => {
		const stop = startQueueSync(
			() => {
				void refreshItems();
				void refreshStreak();
			},
			(items) => (rejected = items)
		);
		if (dev) {
			// Test hook: runs the same code path as dropping an item into the trash can.
			(window as unknown as { __cb: unknown }).__cb = {
				trash: (id: string) => {
					const item = store.items.find((x) => x.id === id);
					return item ? trash(item) : undefined;
				}
			};
		}
		return () => {
			stop?.();
			void saver.flushNow(); // in-app navigation fires no pagehide
			saver.dispose();
		};
	});

	/** Fetches the picture the save moment shows, so it doesn't start as blank paper. Never waits long. */
	function pictureReady(url: string) {
		const img = new Image();
		img.src = url;
		return Promise.race([img.decode().catch(() => {}), new Promise((done) => setTimeout(done, 500))]);
	}

	async function saved(r: ItemDTO | { queued: true } | { rejected: true }) {
		capturing = false;
		if ('rejected' in r) {
			rejected = await failedItems();
			say("That one didn't upload. It's safe on this device, and you can try again.", undefined, 6000);
			return;
		}
		if ('queued' in r) {
			say("Saved on your phone. It'll upload when you're back online.", undefined, 5000);
			return;
		}
		const month = new Date(`${r.monthKey}-01T00:00:00`).toLocaleString('en', { month: 'long' });
		say(`Saved to ${month} box ✨`);
		void refreshStreak();
		view = 'desk'; // the box it lands in is close by there
		await pictureReady(r.thumbUrl);
		store.celebrate(r);
	}

	function uploadedLate(items: ItemDTO[]) {
		void refreshStreak();
		if (rejected.length > 0 || items.length > 1) {
			for (const i of items) store.addItem(i);
			return; // the sheet stays open and says so itself
		}
		// The last one made it: close the sheet and give it its moment.
		issuesOpen = false;
		void saved(items[0]);
	}

	async function trash(item: ItemDTO) {
		store.removeItem(item.id);
		const res = await fetch(`/api/items/${item.id}`, { method: 'DELETE' });
		if (!res.ok && res.status !== 204) {
			store.addItem(item);
			say("Couldn't move that to the trash. Try again.");
			return;
		}
		void refreshStreak();
		say(
			'Moved to trash',
			async () => {
				const back = await fetch(`/api/items/${item.id}/restore`, { method: 'POST' });
				if (back.ok) {
					store.addItem(((await back.json()) as { item: ItemDTO }).item);
					toast = null;
				}
			},
			6000
		);
	}

	function edited(patch: Partial<ItemDTO>) {
		if (!inspecting) return;
		const current = store.items.find((i) => i.id === inspecting!.id);
		if (!current) return;
		const next = { ...current, ...patch };
		store.replaceItem(next);
		inspecting = next;
	}

	const scenePromise = import('#lib/scene/Scene.svelte');
</script>

<svelte:head><title>Collector's Box</title></svelte:head>

{#await scenePromise}
	<div class="loading cloth-page"><p class="slip">Setting up your desk…</p></div>
{:then { default: Scene }}
	<Scene
		{store}
		{decor}
		{saver}
		streak={streak.current}
		bind:view
		cover={decorating ? panelHeight : 0}
		{paint}
		{arrange}
		{scans}
		onInspect={(i: ItemDTO) => (inspecting = i)}
		ontrash={trash}
		ontrashopen={() => (trashOpen = true)}
		oncalendar={() => say(`Longest: ${streak.longest} days`)}
		ontoast={(m: string) => say(m)}
	/>
{:catch}
	<div class="loading cloth-page"><p class="slip">The desk couldn't load. Refresh to try again.</p></div>
{/await}

<header class="top">
	{#if !store.readOnly}
		<div class="side start">
			<button class="patch" onclick={() => (trashOpen = true)} aria-label="Open trash"><Icon name="trash" /></button>
			{#if view === 'desk'}
				<button class="patch" onclick={() => (view = 'room')} aria-label="See the whole room"><Icon name="home" /></button>
			{/if}
		</div>
	{:else}
		<span class="spacer"></span>
	{/if}
	<YearSwitcher {store} />
	<div class="side">
		{#if !store.readOnly}
			<button class="patch" onclick={decorate} aria-label="Decorate"><Icon name="brush" /></button>
		{/if}
		<a class="patch" href="/friends" aria-label="Friends"><Icon name="users" /></a>
	</div>
</header>

<SoundButton />

{#if rejected.length > 0 && !decorating}
	<button
		class="btn plain issues"
		onclick={() => {
			toast = null; // it would cover the sheet
			issuesOpen = true;
		}}
	>
		{rejected.length === 1 ? "1 keepsake didn't upload" : `${rejected.length} keepsakes didn't upload`}
	</button>
{/if}

{#if !decorating}
	<div class="bottom" class:full={store.openMonth !== null && store.deskCount > 0}>
		{#if store.openMonth}
			<button
				class="btn plain"
				onclick={() => {
					store.putBack(store.openMonth!);
					saver.schedule();
				}}>Put back</button
			>
		{/if}
		<button class="tag" onclick={() => (capturing = true)}><Icon name="camera" size={22} /> Snap something</button>
		{#if store.deskCount > 0}
			<button
				class="btn plain"
				onclick={() => {
					store.tidyUp();
					saver.schedule();
				}}>Tidy up</button
			>
		{/if}
	</div>
{/if}

{#if inspecting}
	<InspectView item={inspecting} owner={!store.readOnly} onclose={() => (inspecting = null)} onedited={edited} />
{/if}
{#if trashOpen}
	<TrashPanel onclose={() => (trashOpen = false)} onrestore={(i) => store.addItem(i)} />
{/if}
{#if issuesOpen}
	<UploadIssues items={rejected} onchange={(left) => (rejected = left)} onuploaded={uploadedLate} onclose={() => (issuesOpen = false)} />
{/if}
{#if decorating && paint}
	<DecorPanel {decor} {paint} {arrange} {scans} bind:height={panelHeight} onchange={(d) => (decor = d)} onclose={() => ((decorating = false), (view = viewBefore))} />
{/if}
{#if capturing}<CaptureFlow onsaved={saved} onclose={() => (capturing = false)} />{/if}
{#if toast}
	<p class="slip toast" role="status">
		{toast.message}
		{#if toast.undo}<button class="btn undo" onclick={toast.undo}>Undo</button>{/if}
	</p>
{/if}

<style>
	.loading { position: fixed; inset: 0; display: grid; place-items: center; }
	.top { position: fixed; top: 0; left: 0; right: 0; display: grid; grid-template-columns: 1fr auto 1fr; gap: 0.5rem; align-items: center; padding: max(0.75rem, env(safe-area-inset-top)) 0.75rem 0; z-index: 10; pointer-events: none; }
	.top > * { pointer-events: auto; }
	.side { display: flex; gap: 0.5rem; justify-self: end; }
	.start { justify-self: start; }
	.spacer { width: 2.75rem; }
	.issues { position: fixed; top: calc(max(0.75rem, env(safe-area-inset-top)) + 3.4rem); left: 50%; translate: -50% 0; z-index: 10; font-size: 0.9rem; min-height: 2.5rem; }
	.bottom { position: fixed; left: 0; right: 0; bottom: max(1rem, env(safe-area-inset-bottom)); display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0.7rem; padding: 0 0.75rem; z-index: 10; pointer-events: none; }
	.bottom > * { pointer-events: auto; }
	.undo { min-height: 2.25rem; padding: 0 0.8rem; box-shadow: none; }
	/* All three buttons on one line on a phone; the string would lie across Put back, so only the eyelet stays. */
	@media (max-width: 430px) {
		.full { gap: 0.4rem; }
		.full .tag::after { left: 0.75rem; width: 0.95rem; height: 0.95rem; margin-top: -0.48rem; box-sizing: border-box; border: 3px solid #f0dfb9; border-radius: 50%; background: #6b4526; }
		.full .tag { min-height: 3.1rem; padding: 0 0.8rem 0 2.2rem; font-size: 0.98rem; transform: none; }
		.full .tag :global(svg) { display: none; }
		.full .plain { padding: 0 0.7rem; font-size: 0.9rem; }
	}
	@media (max-width: 384px) {
		.full { gap: 0.3rem; }
		.full .tag::after { left: 0.55rem; }
		.full .tag { padding: 0 0.55rem 0 1.75rem; font-size: 0.85rem; }
		.full .plain { padding: 0 0.45rem; font-size: 0.8rem; }
	}
</style>
