<script lang="ts">
	import { T } from '@threlte/core';
	import type { DeskStore } from './desk.svelte';
	import { monthKeys } from './constants';
	import MonthBox from './MonthBox.svelte';

	let { store, onopen }: { store: DeskStore; onopen: (monthKey: string) => void } = $props();

	const Z = -86;
	const COLORS = ['#e8b4a0', '#f0c987', '#c6d89a', '#9fcfc0', '#a7c4e8', '#c4b2e6', '#eaa7c0', '#f2b27d', '#d9c36f', '#a9d1a0', '#8fb8d6', '#e48f84'];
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
		<T.MeshStandardMaterial color="#7d5a3e" roughness={0.85} />
	</T.Mesh>
{/each}
{#each [-59, 59] as x}
	<T.Mesh position={[x, 28, Z]} castShadow>
		<T.BoxGeometry args={[2, 40, 22]} />
		<T.MeshStandardMaterial color="#6f4f36" roughness={0.85} />
	</T.Mesh>
{/each}
{#each keys as key, i (key)}
	<MonthBox
		monthKey={key}
		color={COLORS[i]}
		slot={slot(i)}
		hasItems={has.has(key)}
		open={store.openMonth === key}
		onpress={() => has.has(key) && onopen(key)}
	/>
{/each}
