<script lang="ts">
	import { SIZES, TAGS, type Size, type Tag } from '#lib/shared/types';
	import { todayIn } from '#lib/shared/dates';

	export interface Details {
		title: string | null;
		note: string | null;
		tag: Tag;
		size: Size;
		isPrivate: boolean;
		itemDate: string;
	}

	let { saving, onsave, onback }: { saving: boolean; onsave: (d: Details) => void; onback: () => void } = $props();

	let itemDate = $state(todayIn(Intl.DateTimeFormat().resolvedOptions().timeZone));
	let title = $state('');
	let note = $state('');
	let tag = $state<Tag>('other');
	let size = $state<Size>('medium');
	let isPrivate = $state(false);

	function save() {
		onsave({ title: title.trim() || null, note: note.trim() || null, tag, size, isPrivate, itemDate });
	}
</script>

<form class="details" onsubmit={(e) => { e.preventDefault(); save(); }}>
	<label>Date <input type="date" bind:value={itemDate} required /></label>
	<label>Title <input bind:value={title} maxlength="80" placeholder="Optional" /></label>
	<label>Note <textarea bind:value={note} maxlength="1000" rows="3" placeholder="Optional"></textarea></label>
	<fieldset>
		<legend>Kind</legend>
		{#each TAGS as t (t)}
			<label class="chip"><input type="radio" name="tag" value={t} bind:group={tag} />{t}</label>
		{/each}
	</fieldset>
	<fieldset>
		<legend>Size</legend>
		{#each SIZES as s (s)}
			<label class="chip"><input type="radio" name="size" value={s} bind:group={size} />{s}</label>
		{/each}
	</fieldset>
	<label class="chip"><input type="checkbox" bind:checked={isPrivate} />Only me</label>
	<div class="bar">
		<button type="button" class="ghost" onclick={onback} disabled={saving}>Back</button>
		<button disabled={saving}>{saving ? 'Saving…' : 'Put it in the box'}</button>
	</div>
</form>

<style>
	.details { position: fixed; inset: 0; background: #1d1612; color: #f3ead8; display: flex; flex-direction: column; gap: 0.75rem; padding: 1rem; overflow: auto; z-index: 50; }
	label { display: grid; gap: 0.25rem; }
	fieldset { border: none; padding: 0; display: flex; flex-wrap: wrap; gap: 0.5rem; }
	legend { margin-bottom: 0.25rem; }
	.chip { display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.35rem 0.7rem; border: 1px solid #6b5645; border-radius: 999px; text-transform: capitalize; }
	.bar { display: flex; justify-content: space-between; align-items: center; margin-top: auto; }
	.ghost { background: none; border: none; color: inherit; font-size: 1rem; }
</style>
