<script lang="ts">
	import { T } from '@threlte/core';
	import { BOX_SETS, type Decor } from '#lib/shared/decor';
	import type { DeskStore } from './desk.svelte';
	import { monthKeys } from './constants';
	import MonthBox from './MonthBox.svelte';
	import { boxSlot, SHELF_ROW_Y, SHELF_Z } from './slots';

	let { store, decor, onopen }: { store: DeskStore; decor: Decor; onopen: (monthKey: string) => void } = $props();

	const keys = $derived(monthKeys(store.year));
	const has = $derived(store.monthsWithItems(store.year));
</script>

<!-- the shelf itself is part of the baked room; these catch the boxes' moving shadows -->
{#each SHELF_ROW_Y as y}
	<T.Mesh position={[0, y + 0.35, SHELF_Z]} rotation.x={-Math.PI / 2} receiveShadow raycast={() => {}}>
		<T.PlaneGeometry args={[114, 20]} />
		<T.ShadowMaterial color="#2a1408" opacity={0.2} depthWrite={false} />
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
