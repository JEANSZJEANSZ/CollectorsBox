<script lang="ts">
	import { interactivity } from '@threlte/extras';
	import { World } from '@threlte/rapier';
	import type { ItemDTO } from '#lib/shared/types';
	import type { Decor } from '#lib/shared/decor';
	import { AmbienceClock, provideAmbience } from './ambience.svelte.ts';
	import CameraRig from './CameraRig.svelte';
	import DragController from './DragController.svelte';
	import Furniture from './Furniture.svelte';
	import ItemBody from './ItemBody.svelte';
	import Lights from './Lights.svelte';
	import PhysicsTune from './PhysicsTune.svelte';
	import Room from './Room.svelte';
	import SaveCelebration from './SaveCelebration.svelte';
	import Shelf from './Shelf.svelte';
	import StreakCalendar from './StreakCalendar.svelte';
	import TrashCan from './TrashCan.svelte';
	import Window from './Window.svelte';
	import { GRAVITY } from './constants';
	import type { DeskStore } from './desk.svelte';
	import { Interaction, provideInteraction } from './interaction';

	let {
		store,
		decor,
		streak,
		onrest,
		onopenbox,
		oninspect,
		ontrash,
		ontrashopen,
		oncalendar
	}: {
		store: DeskStore;
		decor: Decor;
		streak: number;
		onrest: () => void;
		onopenbox: (monthKey: string) => void;
		oninspect: (item: ItemDTO) => void;
		ontrash: (item: ItemDTO) => void;
		ontrashopen: () => void;
		oncalendar: () => void;
	} = $props();

	interactivity();
	provideAmbience(new AmbienceClock());
	const interaction = new Interaction();
	provideInteraction(interaction);
	$effect(() => {
		interaction.trashEnabled = !store.readOnly;
	});
	let trashHot = $state(false);
</script>

<CameraRig />
<DragController />
<Lights />
<Room {decor} />
<Window />
<!-- Fixed steps: one long step on a slow first frame drops resting keepsakes right through the desk. -->
<World gravity={GRAVITY} framerate={60}>
	<PhysicsTune />
	<Furniture {decor} />
	<Shelf {store} {decor} onopen={onopenbox} />
	<SaveCelebration {store} />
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
