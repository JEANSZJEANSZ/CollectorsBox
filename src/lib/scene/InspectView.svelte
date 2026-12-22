<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';
	import { Canvas } from '@threlte/core';
	import { NeutralToneMapping } from 'three';
	import type { ItemDTO, Tag } from '#lib/shared/types';
	import { TAGS } from '#lib/shared/types';
	import InspectScene from './InspectScene.svelte';

	let {
		item,
		owner,
		onclose,
		onedited
	}: {
		item: ItemDTO;
		owner: boolean;
		onclose: () => void;
		onedited: (patch: Pick<ItemDTO, 'title' | 'note' | 'tag' | 'itemDate' | 'monthKey' | 'isPrivate'>) => void;
	} = $props();

	let yaw = $state(0);
	let pitch = $state(0);
	let last: { x: number; y: number } | null = null;
	let editing = $state(false);
	let error = $state<string | null>(null);
	let saving = $state(false);

	// Copies for the edit form.
	let title = $state(item.title ?? '');
	let note = $state(item.note ?? '');
	let tag = $state<Tag>(item.tag);
	let date = $state(item.itemDate);
	let priv = $state(item.isPrivate);

	const pretty = $derived.by(() => {
		const [y, m, d] = item.itemDate.split('-').map(Number);
		return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
	});

	function down(e: PointerEvent) {
		last = { x: e.clientX, y: e.clientY };
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}
	function move(e: PointerEvent) {
		if (!last) return;
		yaw += (e.clientX - last.x) * 0.012;
		pitch = Math.max(-1.2, Math.min(1.2, pitch + (e.clientY - last.y) * 0.012));
		last = { x: e.clientX, y: e.clientY };
	}
	const up = () => (last = null);

	async function save() {
		saving = true;
		error = null;
		try {
			const res = await fetch(`/api/items/${item.id}`, {
				method: 'PATCH',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ title: title.trim() || null, note: note.trim() || null, tag, itemDate: date, isPrivate: priv })
			});
			if (!res.ok) throw new Error();
			const { item: saved } = (await res.json()) as { item: ItemDTO };
			onedited({ title: saved.title, note: saved.note, tag: saved.tag, itemDate: saved.itemDate, monthKey: saved.monthKey, isPrivate: saved.isPrivate });
			editing = false;
		} catch {
			error = "Couldn't save that. Try again in a moment.";
		} finally {
			saving = false;
		}
	}
</script>

<div class="overlay" role="dialog" aria-label="Item details">
	<button class="close" onclick={onclose} aria-label="Close"><Icon name="close" size={24} /></button>
	<div class="view" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} role="presentation">
		<Canvas dpr={[1, 2]} toneMapping={NeutralToneMapping}>
			<InspectScene {item} {yaw} {pitch} />
		</Canvas>
	</div>
	<div class="card">
		{#if editing}
			<label>Title <input bind:value={title} maxlength="80" /></label>
			<label>Note <textarea bind:value={note} maxlength="1000" rows="2"></textarea></label>
			<label>Date <input type="date" bind:value={date} /></label>
			<label>Kind of memory
				<select bind:value={tag}>{#each TAGS as t}<option value={t}>{t}</option>{/each}</select>
			</label>
			<label class="row"><input type="checkbox" bind:checked={priv} /> Only me</label>
			{#if error}<p class="err">{error}</p>{/if}
			<div class="row">
				<button onclick={save} disabled={saving}>Save</button>
				<button class="ghost" onclick={() => (editing = false)}>Cancel</button>
			</div>
		{:else}
			<small>{pretty} · {item.tag}{item.isPrivate ? ' · only me' : ''}</small>
			<h2>{item.title ?? 'Untitled'}</h2>
			{#if item.note}<p class="note">{item.note}</p>{/if}
			{#if owner}<button class="ghost" onclick={() => (editing = true)}>Edit</button>{/if}
		{/if}
	</div>
</div>

<style>
	.overlay { position: fixed; inset: 0; z-index: 50; display: grid; grid-template-rows: 1fr auto; background: rgba(43, 31, 22, 0.88); color: #f3ead8; }
	.view { touch-action: none; min-height: 0; }
	.close { position: absolute; top: max(0.75rem, env(safe-area-inset-top, 0px)); right: 0.75rem; z-index: 2; background: none; border: 0; color: inherit; font-size: 1.4rem; }
	.card { padding: 1rem 1.25rem 1.5rem; display: grid; gap: 0.4rem; max-width: 32rem; width: 100%; margin: 0 auto; box-sizing: border-box; }
	h2 { margin: 0; font-size: 1.25rem; }
	p { margin: 0; opacity: 0.9; }
	.note { max-height: 30vh; overflow: auto; overflow-wrap: anywhere; }
	label { display: grid; gap: 0.2rem; font-size: 0.85rem; }
	.row { display: flex; gap: 0.5rem; align-items: center; }
	input, textarea, select { font: inherit; padding: 0.4rem; border-radius: 0.4rem; border: 1px solid #b8a68a; background: #fbf4e4; color: #3a2a20; }
	button { font: inherit; padding: 0.5rem 1rem; border-radius: 999px; border: 0; background: #d96b4a; color: #fff; }
	button.ghost { background: transparent; border: 1px solid #b8a68a; color: inherit; justify-self: start; }
	.err { color: #ffb4a0; }
</style>
