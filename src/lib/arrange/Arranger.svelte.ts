import type { Box3, Object3D } from 'three';
import type { Decor } from '#lib/shared/decor';
import { addScan, bringBack, fits, moveTo, pieceOf, places, putAway, removeScan, resetPlaces, settle, type Piece, type PieceId, type Places, type Spot, type Surface } from '#lib/shared/pieces';
import type { Scan, ScanId, Scans } from '#lib/shared/scans';

/** Deep enough to go back on a whole evening of moving things about. */
const UNDO_DEPTH = 100;

/** Moving things about: what is picked up, what is chosen, and the way back. */
export class Arranger {
	on = $state(false);
	/** Looking closely at the desk instead of at the whole room. */
	near = $state(false);
	selected = $state<PieceId | null>(null);
	/** The piece under the finger, at the free spot nearest to it. */
	held = $state.raw<{ id: PieceId; spot: Spot } | null>(null);
	/** Where the chosen piece is on screen, in pixels, for the tag beside it. */
	tag = $state.raw<{ x: number; top: number; bottom: number } | null>(null);
	/** How big each piece is, around its own spot. Filled in by the room. */
	readonly boxes = new Map<PieceId, Box3>();
	/** The pieces themselves, to find out which one is touched. */
	readonly bodies = new Map<PieceId, Object3D>();

	#get: () => Decor;
	#set: (decor: Decor) => void;
	#past = $state.raw<Decor[]>([]);

	constructor(get: () => Decor, set: (decor: Decor) => void) {
		this.#get = get;
		this.#set = set;
	}

	/** Every piece's spot right now, with the one being dragged where the finger has it. */
	places: Places = $derived.by(() => {
		const now = places(this.#get());
		if (this.held) now[this.held.id] = this.held.spot;
		return now;
	});
	get scans(): Scans {
		return this.#get().scans;
	}
	/** What a piece is and how big; null for a scan that was deleted. */
	piece(id: PieceId): Piece | null {
		return pieceOf(id, this.scans);
	}
	get canUndo() {
		return this.#past.length > 0;
	}

	start() {
		this.#past = [];
		this.on = true;
	}
	stop() {
		this.on = false;
		this.near = false;
		this.selected = null;
		this.held = null;
		this.tag = null;
	}

	#change(next: Decor) {
		this.remember();
		this.#set(next);
	}
	/** Keeps the room as it is now for `undo`. Call before a change made in small steps with `turn`. */
	remember() {
		this.#past = [...this.#past.slice(1 - UNDO_DEPTH), this.#get()];
	}
	undo() {
		const before = this.#past.at(-1);
		if (!before) return;
		this.#past = this.#past.slice(0, -1);
		this.held = null;
		// Only what arranging changes; colours picked meanwhile stay.
		this.#set({ ...this.#get(), layout: before.layout, props: before.props, scans: before.scans });
		if (this.selected && !this.places[this.selected]) this.selected = null;
	}

	/** Drags to the free spot nearest to `wanted`. Without one, the piece stays where it was. */
	drag(id: PieceId, wanted: Spot) {
		const spot = settle(id, wanted, this.places, this.scans);
		if (spot) this.held = { id, spot };
	}
	drop() {
		const held = this.held;
		if (!held) return;
		this.held = null;
		const was = places(this.#get())[held.id];
		if (was && was.on === held.spot.on && was.a === held.spot.a && was.b === held.spot.b) return;
		this.#change(moveTo(this.#get(), held.id, held.spot));
	}

	/** Moves one step (cm) with the keyboard, hopping over whatever is in the way. */
	nudge(da: number, db: number) {
		const id = this.selected;
		const spot = id && this.places[id];
		if (!id || !spot) return;
		for (let n = 1; n <= 60; n++) {
			const next = settle(id, { ...spot, a: spot.a + da * n, b: spot.b + db * n }, this.places, this.scans);
			if (next && (next.a - spot.a) * da + (next.b - spot.b) * db > 0) return this.#change(moveTo(this.#get(), id, next));
		}
	}
	/** Turns the chosen piece. Call `remember` first. */
	turn(degrees: number) {
		const id = this.selected;
		const spot = id && this.places[id];
		const piece = id && this.piece(id);
		if (!id || !spot || !piece || piece.kind === 'wall') return;
		const turned = { ...spot, turn: ((Math.round(spot.turn + degrees) % 360) + 360) % 360 };
		// A corner may swing into the wall or a neighbour; then it steps aside.
		const next = piece.oblong ? (settle(id, turned, this.places, this.scans) ?? turned) : turned;
		if (this.held?.id === id) this.held = { id, spot: next };
		else this.#set(moveTo(this.#get(), id, next));
	}
	/** Where the chosen piece could stand or hang instead. */
	surfaces(id: PieceId): Surface[] {
		return (['desk', 'sill', 'table', 'floor', 'back', 'side'] as const).filter((on) => fits(id, on, this.scans) && (this.places[id]?.on === on || settle(id, onto(on), this.places, this.scans)));
	}
	moveOnto(on: Surface) {
		const id = this.selected;
		const spot = id && settle(id, { ...onto(on), turn: this.places[id]?.turn ?? 0 }, this.places, this.scans);
		if (id && spot) this.#change(moveTo(this.#get(), id, spot));
	}

	away() {
		if (!this.selected) return;
		const id = this.selected;
		this.held = null;
		this.selected = null;
		this.#change(putAway(this.#get(), id));
	}
	back(id: PieceId) {
		this.#change(bringBack(this.#get(), id));
		this.selected = id;
	}
	reset() {
		this.#change(resetPlaces(this.#get()));
	}

	/** Brings something real into the room and picks it up, ready to be placed. False when every slot is taken. */
	add(scan: Scan): boolean {
		const next = addScan(this.#get(), scan);
		if (!next) return false;
		this.#change(next.decor);
		this.selected = this.places[next.id] ? next.id : null;
		return true;
	}
	rename(id: ScanId, name: string) {
		const scan = this.scans[id];
		if (!scan || !name || name === scan.name) return;
		this.#change({ ...this.#get(), scans: { ...this.scans, [id]: { ...scan, name } } });
	}
	remove(id: ScanId) {
		if (this.selected === id) this.selected = null;
		this.held = null;
		this.#change(removeScan(this.#get(), id));
	}
}

/** A sensible first spot on each surface; `settle` finds the free one nearest to it. */
function onto(on: Surface): Spot {
	const [a, b] = { floor: [20, 90], desk: [15, -24], sill: [-139, 5], table: [0, 0], back: [14, 94], side: [112, 122], beam: [-90, 0] }[on];
	return { on, a, b, turn: 0 };
}
