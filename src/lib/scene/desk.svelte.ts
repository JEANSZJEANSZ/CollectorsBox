import { DESK_CAP } from '#lib/shared/sizes';
import type { ItemDTO, LayoutUpdate, Quat, Vec3 } from '#lib/shared/types';

export class DeskStore {
	items = $state<ItemDTO[]>([]);
	year = $state(new Date().getFullYear());
	openMonth = $state<string | null>(null);
	/** The latest saved keepsake, for the save moment. `n` goes up with every save. */
	celebration = $state.raw<{ item: ItemDTO; n: number } | null>(null);
	readOnly: boolean;

	#now: () => number;
	#pending = new Map<string, LayoutUpdate>();
	#celebrations = 0;

	constructor(items: ItemDTO[], opts: { readOnly: boolean; now?: () => number }) {
		this.items = items;
		this.readOnly = opts.readOnly;
		this.#now = opts.now ?? Date.now;
	}

	get deskItems(): ItemDTO[] {
		return this.items.filter((i) => i.location === 'desk');
	}
	get deskCount(): number {
		return this.deskItems.length;
	}
	boxItems(monthKey: string): ItemDTO[] {
		return this.items.filter((i) => i.location === 'box' && i.monthKey === monthKey);
	}
	monthsWithItems(year: number): Set<string> {
		const out = new Set<string>();
		for (const i of this.items) if (i.monthKey.startsWith(`${year}-`)) out.add(i.monthKey);
		return out;
	}

	#queue(i: ItemDTO) {
		if (this.readOnly) return null;
		const u: LayoutUpdate = {
			id: i.id,
			location: i.location,
			pos: i.pos,
			rot: i.rot,
			layoutUpdatedAt: this.#now()
		};
		this.#pending.set(i.id, u);
		return u;
	}

	#patch(id: string, patch: Partial<ItemDTO>) {
		const idx = this.items.findIndex((i) => i.id === id);
		if (idx < 0) return null;
		this.items[idx] = { ...this.items[idx], ...patch };
		return this.items[idx];
	}

	openBox(monthKey: string): { spilled: ItemDTO[]; leftInBox: number } {
		const boxed = this.boxItems(monthKey);
		const room = Math.max(0, DESK_CAP - this.deskCount);
		const spill = boxed.slice(0, room);
		const spilled: ItemDTO[] = [];
		for (const i of spill) {
			// Not queued yet: the pose is saved when the body comes to rest.
			const p = this.#patch(i.id, { location: 'desk', pos: null, rot: null });
			if (p) spilled.push(p);
		}
		this.openMonth = monthKey;
		return { spilled, leftInBox: boxed.length - spill.length };
	}

	#toBox(pred: (i: ItemDTO) => boolean): LayoutUpdate[] {
		const out: LayoutUpdate[] = [];
		for (const i of this.deskItems.filter(pred)) {
			const p = this.#patch(i.id, { location: 'box', pos: null, rot: null });
			const u = p && this.#queue(p);
			if (u) out.push(u);
		}
		return out;
	}

	putBack(monthKey: string): LayoutUpdate[] {
		const out = this.#toBox((i) => i.monthKey === monthKey);
		if (this.openMonth === monthKey) this.openMonth = null;
		return out;
	}

	tidyUp(): LayoutUpdate[] {
		const out = this.#toBox(() => true);
		this.openMonth = null;
		return out;
	}

	setRestPose(id: string, pos: Vec3, rot: Quat): LayoutUpdate | null {
		const cur = this.items.find((i) => i.id === id);
		if (!cur || cur.location !== 'desk') return null;
		const p = this.#patch(id, { pos, rot });
		return p ? this.#queue(p) : null;
	}

	addItem(item: ItemDTO) {
		this.items = [...this.items.filter((i) => i.id !== item.id), { ...item, location: 'box', pos: null, rot: null }];
	}
	/** A keepsake was just saved: file it in its box and play the save moment. */
	celebrate(item: ItemDTO) {
		this.addItem(item);
		this.year = Number(item.monthKey.slice(0, 4)); // its box has to be on the shelf
		this.celebration = { item, n: ++this.#celebrations };
	}
	/** The save moment `n` is over; without this it would replay when its box is shown again. */
	endCelebration(n: number) {
		if (this.celebration?.n === n) this.celebration = null;
	}
	removeItem(id: string) {
		this.items = this.items.filter((i) => i.id !== id);
		this.#pending.delete(id);
	}
	replaceItem(item: ItemDTO) {
		const idx = this.items.findIndex((i) => i.id === item.id);
		if (idx >= 0) this.items[idx] = item;
	}

	pendingUpdates(): LayoutUpdate[] {
		const out = [...this.#pending.values()];
		this.#pending.clear();
		return out;
	}
}
