import { getContext, setContext } from 'svelte';

export interface DragHandle {
	/** The pointer moved far enough that this is a drag, not a tap. */
	begin(): void;
	move(x: number, z: number): void;
	hoverTrash(inside: boolean): void;
	release(vx: number, vz: number, inTrash: boolean, moved: boolean): void;
}

/** Shared state between item bodies, the drag controller and the trash can. */
export class Interaction {
	drag: DragHandle | null = null;
	/** True from pointer down on an item until pointer up (so the camera ignores that drag). */
	pressed = false;
	/** Trash target in client (screen) pixels; the TrashCan keeps it current. */
	trashScreen: { x: number; y: number; r: number } | null = null;
	trashEnabled = true;
}

const KEY = Symbol('cb-interaction');
export const provideInteraction = (i: Interaction) => setContext(KEY, i);
export const useInteraction = () => getContext<Interaction>(KEY);
