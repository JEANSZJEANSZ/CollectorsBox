import { paintUrl, type Decor, type WallSide } from '#lib/shared/decor';
import { TRAY, type PaintView, type RollerId } from './wall';
import { WallPaint } from './WallPaint.svelte';

const SIDES: WallSide[] = ['back', 'side'];

/** A wall as it was sent to the server, before the decor that uses it was saved. */
interface Sent {
	revision: number;
	id: string | null;
}

/**
 * One person's painted walls, and the roller in hand.
 * Safe to create on the server, where it does nothing; in the browser it starts loading saved paint at once.
 */
export class PaintSession implements PaintView {
	readonly walls: Record<WallSide, WallPaint> = { back: new WallPaint('back'), side: new WallPaint('side') };
	facing = $state<WallSide | null>(null);
	color = $state(TRAY[3].color);
	roller = $state<RollerId>('medium');
	#ownerId: string;
	#saved: Decor['paint'];
	#sent: Partial<Record<WallSide, Sent>> = {};

	constructor(ownerId: string, saved: Decor['paint']) {
		this.#ownerId = ownerId;
		this.#saved = { back: saved.back, side: saved.side };
		if (typeof document !== 'undefined') for (const side of SIDES) void this.#load(side);
	}

	get dirty(): boolean {
		return SIDES.some((side) => this.walls[side].dirty);
	}

	async #load(side: WallSide): Promise<void> {
		const id = this.#saved[side];
		if (id) await this.walls[side].load(paintUrl(this.#ownerId, id));
	}

	/** Loads again any wall whose saved paint failed to load. */
	async retry(): Promise<void> {
		await Promise.all(SIDES.filter((side) => this.walls[side].status === 'failed').map((side) => this.#load(side)));
	}

	/**
	 * Uploads the changed walls and gives the ids to put in the decor. Rejects if an upload fails; the paint stays,
	 * and trying again only sends what hasn't arrived. Call `saved` once the decor itself is saved.
	 */
	async save(): Promise<Decor['paint']> {
		const paint = { ...this.#saved };
		for (const side of SIDES) {
			const wall = this.walls[side];
			wall.end();
			if (!wall.dirty) {
				// Undone since an earlier attempt: the saved picture stands.
				delete this.#sent[side];
				continue;
			}
			const { revision } = wall;
			let sent = this.#sent[side];
			if (sent?.revision !== revision) {
				sent = { revision, id: wall.hasPaint ? await upload(await wall.toBlob()) : null };
				this.#sent[side] = sent;
			}
			paint[side] = sent.id;
		}
		return paint;
	}

	/** Call with what `save` gave, once the decor with those ids is saved. */
	saved(paint: Decor['paint']): void {
		this.#saved = { back: paint.back, side: paint.side };
		for (const side of SIDES) {
			const sent = this.#sent[side];
			if (sent && sent.id === paint[side]) this.walls[side].markSaved(sent.revision, sent.id !== null);
		}
		// The server deletes a picture once it is replaced, so its id must not be used again.
		this.#sent = {};
	}

	/** Back to the last saved state. */
	async discard(): Promise<void> {
		this.#sent = {};
		await Promise.all(SIDES.map((side) => (this.walls[side].revert() ? undefined : this.#load(side))));
	}
}

async function upload(picture: Blob): Promise<string> {
	const res = await fetch('/api/me/paint', {
		method: 'POST',
		headers: { 'content-type': 'image/webp' },
		body: picture,
		signal: AbortSignal.timeout(30_000)
	});
	if (!res.ok) throw new Error(`paint upload: ${res.status}`);
	return ((await res.json()) as { id: string }).id;
}
