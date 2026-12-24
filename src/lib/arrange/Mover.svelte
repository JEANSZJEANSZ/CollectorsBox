<script lang="ts">
	import { dev } from '$app/env';
	import { useTask, useThrelte } from '@threlte/core';
	import * as THREE from 'three';
	import { pieceIds, pose, type Piece, type PieceId } from '#lib/shared/pieces';
	import { aimAt, frameOf, pick, touched, type Frame } from './aim';
	import type { Look } from '#lib/scene/look.svelte.ts';
	import type { Arranger } from './Arranger.svelte.ts';

	let { arrange, surface, look: view }: { arrange: Arranger; surface: HTMLElement; look: Look } = $props();
	const { camera } = useThrelte();
	const ray = new THREE.Raycaster();
	const point = new THREE.Vector3();
	const pointer = new THREE.Vector2();
	/** A finger may tremble this much and still be a tap. */
	const TAP = 7;

	function frames(): [PieceId, Frame, Piece][] {
		const { width, height } = surface.getBoundingClientRect();
		const { places, scans } = arrange;
		return pieceIds(scans).flatMap((id): [PieceId, Frame, Piece][] => {
			const [spot, piece] = [places[id], arrange.piece(id)];
			return spot && piece ? [[id, frameOf(piece, spot, places.table, arrange.boxes.get(id), camera.current, width, height), piece]] : [];
		});
	}
	if (dev) (window as unknown as { __cbPieces: unknown }).__cbPieces = () => Object.fromEntries(frames().map(([id, f]) => [id, f])); // read by e2e tests
	function look(x: number, y: number, rect: DOMRect) {
		pointer.set((x / rect.width) * 2 - 1, 1 - (y / rect.height) * 2);
		ray.setFromCamera(pointer, camera.current);
	}
	function under(x: number, y: number, rect: DOMRect): PieceId | null {
		look(x, y, rect);
		return pick(x, y, frames(), touched(ray, arrange.bodies, arrange.places));
	}
	function onscreen(id: PieceId, rect: DOMRect) {
		const spot = arrange.places[id]!;
		const p = pose(spot, arrange.places.table);
		// Plants on the beam are held by the pot, not by the hook.
		point.set(p.x, arrange.piece(id)?.kind === 'beam' ? 100 : p.y, p.z).project(camera.current);
		return { x: (point.x * 0.5 + 0.5) * rect.width, y: (0.5 - point.y * 0.5) * rect.height };
	}

	$effect(() => {
		const el = surface;
		/** `dx, dy`: from the finger to the spot the piece stands on, so it doesn't jump when picked up. */
		let grip: { pointer: number; id: PieceId; x: number; y: number; dx: number; dy: number; dragging: boolean } | null = null;

		/** A touch beside everything: a tap lets go of the chosen piece, a drag looks round the room. */
		let beside: { pointer: number; x: number; y: number } | null = null;

		/** What was chosen before this touch. */
		let chosen: PieceId | null = null;

		const letGo = () => {
			const moved = arrange.held;
			grip = null;
			view.busy = false;
			el.style.cursor = '';
			arrange.drop();
			if (moved) navigator.vibrate?.(8);
		};
		const ondown = (e: PointerEvent) => {
			if (!e.isPrimary) {
				// A second finger zooms, so the piece stays where it is by now.
				if (grip) {
					const { dragging } = grip;
					letGo();
					if (!dragging) arrange.selected = chosen; // it was never meant
				}
				beside = null;
				return;
			}
			if (grip) letGo(); // its lift was missed
			if (e.button !== 0) return;
			const rect = el.getBoundingClientRect();
			const [x, y] = [e.clientX - rect.left, e.clientY - rect.top];
			const id = under(x, y, rect);
			chosen = arrange.selected;
			beside = id ? null : { pointer: e.pointerId, x, y };
			if (!id) return;
			arrange.selected = id;
			view.busy = true;
			const base = onscreen(id, rect);
			grip = { pointer: e.pointerId, id, x, y, dx: base.x - x, dy: base.y - y, dragging: false };
			try {
				el.setPointerCapture(e.pointerId);
			} catch {
				// Already lifted; dragging still works without capture.
			}
		};
		const onmove = (e: PointerEvent) => {
			const rect = el.getBoundingClientRect();
			const [x, y] = [e.clientX - rect.left, e.clientY - rect.top];
			if (!grip) {
				if (e.pointerType === 'mouse') el.style.cursor = under(x, y, rect) ? 'grab' : 'default';
				return;
			}
			if (e.pointerId !== grip.pointer) return;
			if (!grip.dragging && Math.hypot(x - grip.x, y - grip.y) < TAP) return;
			grip.dragging = true;
			el.style.cursor = 'grabbing';
			look(x + grip.dx, y + grip.dy, rect);
			const piece = arrange.piece(grip.id);
			const wanted = piece && aimAt(piece, ray.ray, arrange.places, arrange.places[grip.id]?.turn ?? 0);
			if (wanted) arrange.drag(grip.id, wanted);
		};
		const end = (e: PointerEvent) => {
			if (e.pointerId === beside?.pointer) {
				const rect = el.getBoundingClientRect();
				if (Math.hypot(e.clientX - rect.left - beside.x, e.clientY - rect.top - beside.y) < TAP) arrange.selected = null;
				beside = null;
			}
			if (e.pointerId === grip?.pointer) letGo();
		};
		const onwheel = (e: WheelEvent) => {
			// The wheel alone zooms. With Shift, some browsers call it sideways.
			const by = e.deltaY || e.deltaX;
			if (!e.shiftKey || !arrange.selected || !by) return;
			e.preventDefault();
			// One undo for a whole spin of the wheel.
			if (!spinning) arrange.remember();
			clearTimeout(spinning);
			spinning = setTimeout(() => (spinning = undefined), 500);
			arrange.turn(THREE.MathUtils.clamp(-by / 10, -10, 10));
		};
		let spinning: ReturnType<typeof setTimeout> | undefined;

		el.addEventListener('pointerdown', ondown);
		el.addEventListener('pointermove', onmove);
		el.addEventListener('pointerup', end);
		el.addEventListener('pointercancel', end);
		el.addEventListener('wheel', onwheel, { passive: false });
		return () => {
			clearTimeout(spinning);
			el.removeEventListener('pointerdown', ondown);
			el.removeEventListener('pointermove', onmove);
			el.removeEventListener('pointerup', end);
			el.removeEventListener('pointercancel', end);
			el.removeEventListener('wheel', onwheel);
			if (grip) letGo();
		};
	});

	const STEPS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
	function onkeydown(e: KeyboardEvent) {
		if (!arrange.selected || e.ctrlKey || e.metaKey || e.altKey || (e.target instanceof HTMLElement && e.target.matches('select, input'))) return;
		const spot = arrange.places[arrange.selected];
		const step = STEPS[e.key];
		if (step && spot) {
			const far = e.shiftKey ? 1 : 5;
			const wall = spot.on === 'back' || spot.on === 'side';
			// Seen from the room, the window wall runs the other way; on a wall, up is up.
			arrange.nudge(step[0] * far * (spot.on === 'side' ? -1 : 1), step[1] * far * (wall ? -1 : 1));
		} else if (e.key === '[' || e.key === ']') {
			arrange.remember();
			arrange.turn(e.key === '[' ? 15 : -15);
		} else if (e.key === 'Delete') arrange.away();
		else return;
		e.preventDefault();
	}

	// The tag follows its piece, also while the camera glides.
	useTask(() => {
		const id = arrange.selected;
		const spot = id && arrange.places[id];
		const piece = id && arrange.piece(id);
		if (!spot || !piece) {
			if (arrange.tag) arrange.tag = null;
			return;
		}
		const { width, height } = surface.getBoundingClientRect();
		const f = frameOf(piece, spot, arrange.places.table, arrange.boxes.get(id), camera.current, width, height);
		const x = (f.left + f.right) / 2;
		const t = arrange.tag;
		if (!t || Math.abs(t.x - x) > 0.5 || Math.abs(t.top - f.top) > 0.5 || Math.abs(t.bottom - f.bottom) > 0.5) arrange.tag = { x, top: f.top, bottom: f.bottom };
	});
</script>

<svelte:window {onkeydown} />
