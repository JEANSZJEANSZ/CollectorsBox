<script lang="ts">
	import { SIZES, TAGS, type Size, type Tag } from '#lib/shared/types';
	import { todayIn } from '#lib/shared/dates';
	import Icon from '#lib/ui/Icon.svelte';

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

<form class="cap details" onsubmit={(e) => { e.preventDefault(); save(); }}>
	<div class="scroll">
		<div class="sheet">
			<h2>A few details</h2>
			<label class="field">Date <input type="date" bind:value={itemDate} required /></label>
			<label class="field">Title <input bind:value={title} maxlength="80" placeholder="Optional" /></label>
			<label class="field">Note <textarea bind:value={note} maxlength="1000" rows="3" placeholder="Optional"></textarea></label>
			<fieldset>
				<legend>Kind</legend>
				<div class="chips">
					{#each TAGS as t (t)}
						<label class="chip"><input type="radio" name="tag" value={t} bind:group={tag} /><span>{t}</span></label>
					{/each}
				</div>
			</fieldset>
			<fieldset>
				<legend>Size</legend>
				<div class="chips">
					{#each SIZES as s (s)}
						<label class="chip"><input type="radio" name="size" value={s} bind:group={size} /><span>{s}</span></label>
					{/each}
				</div>
			</fieldset>
			<label class="private">
				<input type="checkbox" bind:checked={isPrivate} />
				<span class="track" aria-hidden="true"><span class="knob"></span></span>
				<span class="private-text"><strong>Only me</strong><small>Friends won't see it on your desk.</small></span>
			</label>
		</div>
	</div>
	<div class="cap-bar">
		<button type="button" class="cap-btn quiet" onclick={onback} disabled={saving}><Icon name="arrow-left" size={18} />Back</button>
		<button class="cap-btn" disabled={saving}>{saving ? 'Saving…' : 'Put it in the box'}</button>
	</div>
</form>

<style>
	.scroll { flex: 1; min-height: 0; overflow: auto; padding: 1.1rem 1rem 2rem; display: flex; }
	.sheet { margin: auto; width: min(100%, 24rem); box-sizing: border-box; display: grid; gap: 1rem; padding: 1.7rem 1.35rem 1.4rem; border-radius: 0.9rem; background: linear-gradient(var(--band), var(--band)) top / 100% 0.5rem no-repeat, var(--paper); color: var(--ink); box-shadow: 0 14px 30px rgba(0, 0, 0, 0.35); }
	h2 { margin: 0; font-size: 1.35rem; font-weight: 800; letter-spacing: -0.02em; }
	.field { display: grid; gap: 0.35rem; font-weight: 700; font-size: 0.88rem; color: var(--soft); }
	input:not([type='radio']):not([type='checkbox']),
	textarea { font: inherit; font-weight: 500; font-size: 1rem; color: var(--ink); min-height: 2.75rem; box-sizing: border-box; width: 100%; padding: 0.55rem 0.8rem; border: 1.5px solid #dccfb4; border-radius: 0.7rem; background: #fffaf0; }
	input[type='date'] { -webkit-appearance: none; appearance: none; display: block; min-width: 0; max-width: 100%; }
	input[type='date']::-webkit-date-and-time-value { text-align: left; }
	textarea { resize: vertical; }
	input::placeholder, textarea::placeholder { color: #a8957f; }
	fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
	legend { padding: 0; margin-bottom: 0.4rem; font-weight: 700; font-size: 0.88rem; color: var(--soft); }
	.chips { display: flex; flex-wrap: wrap; gap: 0.45rem; }
	.chip { position: relative; display: inline-flex; }
	.chip input, .private input { position: absolute; opacity: 0; width: 100%; height: 100%; margin: 0; inset: 0; cursor: pointer; }
	.chip span { display: inline-flex; align-items: center; min-height: 2.75rem; padding: 0 1rem; border-radius: 999px; border: 1.5px solid #dccfb4; background: #fffaf0; color: var(--soft); font-weight: 600; text-transform: capitalize; transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease; }
	.chip input:checked + span { background: var(--dark); border-color: var(--dark); color: var(--paper); }
	.chip input:focus-visible + span, .private input:focus-visible ~ .track { outline: 3px solid var(--accent); outline-offset: 2px; }
	.private { position: relative; display: flex; align-items: center; gap: 0.8rem; min-height: 2.75rem; padding: 0.4rem 0; }
	.track { flex: none; width: 2.9rem; height: 1.75rem; border-radius: 999px; background: #dccfb4; padding: 0.2rem; box-sizing: border-box; transition: background-color 120ms ease; }
	.knob { display: block; width: 1.35rem; height: 1.35rem; border-radius: 50%; background: #fffaf0; box-shadow: 0 1px 3px rgba(58, 42, 32, 0.35); transition: transform 120ms ease; }
	.private input:checked ~ .track { background: var(--dark); }
	.private input:checked ~ .track .knob { transform: translateX(1.15rem); }
	.private-text { display: grid; }
	.private-text strong { font-size: 1rem; }
	.private-text small { color: var(--faint); font-size: 0.82rem; }
	@media (max-width: 480px) {
		.scroll { padding: 0 0 2rem; }
		.sheet { width: 100%; margin: 0 0 auto; border-radius: 0; box-shadow: none; padding: 1.7rem 1.25rem 1.4rem; }
	}
	@media (prefers-reduced-motion: reduce) { .chip span, .track, .knob { transition: none; } }
</style>
