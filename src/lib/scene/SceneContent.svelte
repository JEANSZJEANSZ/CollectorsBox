<script lang="ts">
	import { interactivity } from '@threlte/extras';
	import { World } from '@threlte/rapier';
	import type { ItemDTO } from '#lib/shared/types';
	import CameraRig from './CameraRig.svelte';
	import DeskCorner from './DeskCorner.svelte';
	import DragController from './DragController.svelte';
	import ItemBody from './ItemBody.svelte';
	import PhysicsTune from './PhysicsTune.svelte';
	import Shelf from './Shelf.svelte';
	import StreakCalendar from './StreakCalendar.svelte';
	import TrashCan from './TrashCan.svelte';
	import { GRAVITY } from './constants';
	import type { DeskStore } from './desk.svelte';
	import { Interaction, provideInteraction } from './interaction';

	let {
		store,
		streak,
		onrest,
		onopenbox,
		oninspect,
		ontrash,
		ontrashopen,
		oncalendar
	}: {
		store: DeskStore;
		streak: number;
		onrest: () => void;
		onopenbox: (monthKey: string) => void;
		oninspect: (item: ItemDTO) => void;
		ontrash: (item: ItemDTO) => void;
		ontrashopen: () => void;
		oncalendar: () => void;
	} = $props();

	interactivity();
	const interaction = new Interaction();
	provideInteraction(interaction);
	$effect(() => {
		interaction.trashEnabled = !store.readOnly;
	});
	let trashHot = $state(false);
</script>

<CameraRig />
<DragController />
<World gravity={GRAVITY}>
	<PhysicsTune />
	<DeskCorner />
	<Shelf {store} onopen={onopenbox} />
	<StreakCalendar {streak} onpress={oncalendar} />
	{#if !store.readOnly}
		<TrashCan hot={trashHot} onopen={ontrashopen} />
	{/if}
	{#each store.deskItems as item (item.id)}
		<ItemBody
			{item}
			{store}
			{onrest}
			{oninspect}
			ontrashzone={(_i, inside) => (trashHot = inside)}
			ontrashdrop={(i) => {
				trashHot = false;
				ontrash(i);
			}}
		/>
	{/each}
</World>
