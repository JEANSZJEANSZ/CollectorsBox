<script lang="ts">
	import { untrack } from 'svelte';
	import { interactivity } from '@threlte/extras';
	import { World } from '@threlte/rapier';
	import type { Arranger } from '#lib/arrange/Arranger.svelte.ts';
	import Mover from '#lib/arrange/Mover.svelte';
	import type { ItemDTO } from '#lib/shared/types';
	import RoomSounds from '#lib/sound/RoomSounds.svelte';
	import type { Decor } from '#lib/shared/decor';
	import Painter from '#lib/paint/Painter.svelte';
	import type { PaintSession } from '#lib/paint/PaintSession.svelte.ts';
	import type { ScanFiles } from '#lib/scan/ScanFiles';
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
	import { GRAVITY } from './constants';
	import type { DeskStore } from './desk.svelte';
	import { Interaction, provideInteraction } from './interaction';
	import type { Look } from './look.svelte.ts';
	import type { View } from './view';

	let {
		store,
		decor,
		streak,
		view,
		look,
		cover,
		paint,
		arrange,
		scans,
		surface,
		onready,
		onfail,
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
		view: View;
		look: Look;
		cover: number;
		paint?: PaintSession;
		arrange?: Arranger;
		scans?: ScanFiles;
		/** What the roller or a piece is dragged over. */
		surface: HTMLElement | undefined;
		onready: () => void;
		onfail: () => void;
		onrest: () => void;
		onopenbox: (monthKey: string) => void;
		oninspect: (item: ItemDTO) => void;
		ontrash: (item: ItemDTO) => void;
		ontrashopen: () => void;
		oncalendar: () => void;
	} = $props();

	interactivity();
	const ambience = provideAmbience(new AmbienceClock(untrack(() => decor.weather)));
	$effect.pre(() => {
		const { weather } = decor;
		untrack(() => ambience.setWeather(weather));
	});
	const interaction = new Interaction();
	provideInteraction(interaction);
	$effect(() => {
		interaction.trashEnabled = !store.readOnly;
	});
	let trashHot = $state(false);
</script>

<CameraRig {view} {look} {cover} {paint} {arrange} />
<DragController />
<Lights />
<RoomSounds {decor} />
<Room {decor} {paint} {arrange} {scans} {onready} {onfail} />
{#if paint?.facing && surface}<Painter {paint} {surface} />{/if}
{#if arrange?.on && surface}<Mover {arrange} {surface} {look} />{/if}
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
