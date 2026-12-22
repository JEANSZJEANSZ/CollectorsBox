<script lang="ts">
	import { T } from '@threlte/core';
	import { BOX_SETS, WOODS, type Decor } from '#lib/shared/decor';
	import type { DeskStore } from './desk.svelte';
	import { monthKeys } from './constants';
	import MonthBox from './MonthBox.svelte';

	let { store, decor, onopen }: { store: DeskStore; decor: Decor; onopen: (monthKey: string) => void } = $props();

	const Z = -86;
	const ROW_Y = [50, 22]; // plank tops: January–June on top, July–December below
	const keys = $derived(monthKeys(store.year));
	const has = $derived(store.monthsWithItems(store.year));
	function slot(i: number): [number, number, number] {
		const row = Math.floor(i / 6);
		const col = i % 6;
		return [(col - 2.5) * 18.5, ROW_Y[row] + 6, Z];
	}
</script>

{#each ROW_Y as y}
	<T.Mesh position={[0, y - 1, Z]} castShadow receiveShadow>
		<T.BoxGeometry args={[118, 2, 22]} />
		<T.MeshStandardMaterial color={WOODS[decor.wood].shelf} roughness={0.85} />
	</T.Mesh>
{/each}
{#each [-59, 59] as x}
	<T.Mesh position={[x, 28, Z]} castShadow>
		<T.BoxGeometry args={[2, 40, 22]} />
		<T.MeshStandardMaterial color={WOODS[decor.wood].shelfSide} roughness={0.85} />
	</T.Mesh>
{/each}
{#each keys as key, i (key)}
	<MonthBox
		monthKey={key}
		color={BOX_SETS[decor.boxes].colors[i]}
		slot={slot(i)}
		hasItems={has.has(key)}
		open={store.openMonth === key}
		celebrating={store.celebration?.item.monthKey === key ? store.celebration.n : 0}
		onpress={() => has.has(key) && onopen(key)}
	/>
{/each}
