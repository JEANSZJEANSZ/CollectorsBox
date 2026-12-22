<script lang="ts">
	import { T } from '@threlte/core';
	import { onDestroy } from 'svelte';
	import { BOX_SETS, WOODS, type Decor } from '#lib/shared/decor';
	import type { DeskStore } from './desk.svelte';
	import { monthKeys } from './constants';
	import MonthBox from './MonthBox.svelte';
	import { boardTexture } from './props/surfaces';
	import { boxSlot, SHELF_ROW_Y, SHELF_Z } from './slots';

	let { store, decor, onopen }: { store: DeskStore; decor: Decor; onopen: (monthKey: string) => void } = $props();

	const grain = boardTexture(2, 31);
	onDestroy(() => grain.dispose());
	const keys = $derived(monthKeys(store.year));
	const has = $derived(store.monthsWithItems(store.year));
</script>

{#each SHELF_ROW_Y as y}
	<T.Mesh position={[0, y - 1, SHELF_Z]} castShadow receiveShadow>
		<T.BoxGeometry args={[118, 2, 22]} />
		<T.MeshStandardMaterial map={grain} color={WOODS[decor.wood].shelf} roughness={0.85} />
	</T.Mesh>
{/each}
{#each [-59, 59] as x}
	<T.Mesh position={[x, 28, SHELF_Z]} castShadow>
		<T.BoxGeometry args={[2, 40, 22]} />
		<T.MeshStandardMaterial color={WOODS[decor.wood].shelfSide} roughness={0.85} />
	</T.Mesh>
{/each}
{#each keys as key, i (key)}
	<MonthBox
		monthKey={key}
		color={BOX_SETS[decor.boxes].colors[i]}
		slot={boxSlot(i)}
		hasItems={has.has(key)}
		open={store.openMonth === key}
		celebrating={store.celebration?.item.monthKey === key ? store.celebration.n : 0}
		onpress={() => has.has(key) && onopen(key)}
	/>
{/each}
