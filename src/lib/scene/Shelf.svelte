<script lang="ts">
	import { T } from '@threlte/core';
	import { Color } from 'three';
	import { BOX_SETS, WOODS, type Decor } from '#lib/shared/decor';
	import type { DeskStore } from './desk.svelte';
	import { monthKeys } from './constants';
	import MonthBox from './MonthBox.svelte';
	import { BOX_D, BOX_H, BOX_W, boxSlot, SHELF_ROW_Y, SHELF_Z } from './slots';

	let { store, decor, onopen }: { store: DeskStore; decor: Decor; onopen: (monthKey: string) => void } = $props();

	const keys = $derived(monthKeys(store.year));
	/** Shaded wood for the spot a box leaves behind; the baked shelf was never lit there. */
	const bare = $derived(`#${new Color(WOODS[decor.wood].color).multiplyScalar(0.7).getHexString()}`);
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
	{@const [x, y, z] = boxSlot(i)}
	<T.Mesh position={[x, y - BOX_H / 2 + 0.25, z]} rotation.x={-Math.PI / 2} receiveShadow raycast={() => {}}>
		<T.PlaneGeometry args={[BOX_W + 0.6, BOX_D + 0.6]} />
		<T.MeshStandardMaterial color={bare} roughness={0.9} />
	</T.Mesh>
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
