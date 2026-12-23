import { prefersReducedMotion } from 'svelte/motion';
import { encodeWebp } from '#lib/capture/encode';
import type { WallSide } from '#lib/shared/decor';
import { swing } from './swing';
import { pixelsPerCm, WALL_AREAS, type WallPaintView } from './wall';

/** One pass of the roller, in canvas pixels. */
export interface Stroke {
	color: string;
	width: number;
	/** Exactly where the middle of the roller went. */
	points: { x: number; y: number }[];
	/** Which way the sleeve lay at each point, in radians. 0 is level. */
	turns: number[];
}

/** Something undo can take back: a stroke, or null for wiping the wall clean. */
interface Action {
	stroke: Stroke | null;
	/** The wall's revision once this is done. */
	revision: number;
}

type MakeCanvas = (w: number, h: number) => HTMLCanvasElement;

/** A thin outline, in pixels, that closes the specks browsers leave where two shapes only just meet. */
const SEAL = 1;
/** Steps of a stroke drawn in one go. */
const PIECE = 32;
const UNDO_STEPS = 30;
/** How much of the wall a roller touches at once, along its path. */
const DAB_CM = 6;
const DRY_SECONDS = 1.6;
/** Drying goes in small steps: very faint fades would round to nothing in an 8-bit picture and never finish. */
const FADE_EVERY = 0.05;
const FADE = 0.12;

function browserCanvas(w: number, h: number): HTMLCanvasElement {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	return c;
}

type Path = Pick<CanvasRenderingContext2D, 'moveTo' | 'lineTo' | 'closePath'>;

/** Adds a four-sided shape, always wound the same way round: opposite windings would cut holes where shapes overlap. */
function face(ctx: Path, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, x4: number, y4: number) {
	const flip = (x3 - x1) * (y4 - y2) - (x4 - x2) * (y3 - y1) < 0;
	ctx.moveTo(x1, y1);
	if (flip) ctx.lineTo(x4, y4);
	else ctx.lineTo(x2, y2);
	ctx.lineTo(x3, y3);
	if (flip) ctx.lineTo(x2, y2);
	else ctx.lineTo(x4, y4);
	ctx.closePath();
}

function wedge(ctx: Path, p: { x: number; y: number }, ax: number, ay: number, bx: number, by: number) {
	face(ctx, p.x, p.y, p.x + ax, p.y + ay, p.x + bx, p.y + by, p.x, p.y);
}

/** A canvas drawn on in wall pixels, whatever its own size. */
class Layer {
	readonly canvas: HTMLCanvasElement;
	readonly ctx: CanvasRenderingContext2D;

	constructor(
		make: MakeCanvas,
		private w: number,
		private h: number,
		shrink = 1
	) {
		this.canvas = make(Math.round(w / shrink), Math.round(h / shrink));
		const ctx = this.canvas.getContext('2d');
		if (!ctx) throw new Error('no 2D canvas');
		this.ctx = ctx;
		ctx.setTransform(this.canvas.width / w, 0, 0, this.canvas.height / h, 0, 0);
	}

	wipe() {
		this.ctx.clearRect(0, 0, this.w, this.h);
	}

	copy(from: CanvasImageSource) {
		this.wipe();
		this.ctx.drawImage(from, 0, 0, this.w, this.h);
	}

	/** Draws a stroke up to its last point, from the step that ends at point number `start`. */
	roll({ color, width, points, turns }: Stroke, start = 1) {
		const { ctx } = this;
		const r = (width - SEAL) / 2;
		ctx.fillStyle = color;
		ctx.strokeStyle = color;
		ctx.lineWidth = SEAL;
		ctx.lineJoin = 'round';
		ctx.beginPath();
		let last = start - 1;
		let steps = 0;
		for (let i = start; i < points.length; i++) {
			const p = points[last];
			const q = points[i];
			const turned = Math.abs(turns[i] - turns[last]) * r;
			// Steps too small to see are taken together; a slow stroke has thousands of them.
			if (i < points.length - 1 && turned < 1 && Math.hypot(q.x - p.x, q.y - p.y) < 2) continue;
			// Where the sleeve's end is, seen from its middle, once it has turned.
			const bx = Math.cos(turns[i]) * r;
			const by = Math.sin(turns[i]) * r;
			if (turned > SEAL / 4) {
				// Turning on the spot sweeps a wedge on either side of the middle...
				const ax = Math.cos(turns[last]) * r;
				const ay = Math.sin(turns[last]) * r;
				wedge(ctx, p, ax, ay, bx, by);
				wedge(ctx, p, -ax, -ay, -bx, -by);
			}
			// ...and rolling on sweeps a band.
			face(ctx, p.x + bx, p.y + by, q.x + bx, q.y + by, q.x - bx, q.y - by, p.x - bx, p.y - by);
			last = i;
			if (++steps % PIECE === 0) {
				// Long paths get slow to fill. The outline hides where the pieces meet.
				ctx.fill();
				ctx.stroke();
				ctx.beginPath();
			}
		}
		ctx.fill();
		ctx.stroke();
	}

	dab({ color, width, points }: Stroke, height: number) {
		this.ctx.fillStyle = color;
		this.ctx.fillRect(points[0].x - width / 2, points[0].y - height / 2, width, height);
	}

	fade(amount: number) {
		const { ctx } = this;
		ctx.globalCompositeOperation = 'destination-out';
		ctx.globalAlpha = amount;
		ctx.fillRect(0, 0, this.w, this.h);
		ctx.globalAlpha = 1;
		ctx.globalCompositeOperation = 'source-over';
	}
}

/**
 * The paint on one wall. Canvases are only made when first needed, so creating one is safe on the server;
 * everything else is for the browser.
 */
export class WallPaint implements WallPaintView {
	/** Raised when `canvas` changes. */
	version = $state(0);
	/** Raised when `wet` changes. */
	wetVersion = $state(0);
	hasPaint = $state(false);
	canUndo = $state(false);
	/** True while some paint is still wet, so `dry` has work to do. */
	drying = $state(false);

	/** Names what is on the wall right now. Undoing gives back the earlier name. */
	#revision = $state(0);
	#savedRevision = $state(0);
	#savedHasPaint = $state(false);
	#loading = $state<'loading' | 'failed' | null>(null);

	readonly #make: MakeCanvas;
	readonly #w: number;
	readonly #h: number;
	/** Pixels per centimetre. */
	readonly #scale: number;
	#paintLayer: Layer | undefined;
	#wetLayer: Layer | undefined;
	/** Everything too old to undo. */
	#base: Layer | undefined;
	#baseHasPaint = false;
	#baseRevision = 0;
	#actions: Action[] = [];
	/** The wall as it was just before the newest stroke, and that stroke's revision. */
	#before: Layer | undefined;
	#beforeNext = -1;
	/** The saved wall, kept from the first change on so discarding needs no download. */
	#kept: Layer | undefined;
	#keptRevision = -1;
	#lastRevision = 0;
	#loads = 0;

	#live: Stroke | null = null;
	/** The live stroke has gone far enough to be a stripe, not a dab. */
	#rolling = false;
	/** The live stroke has put paint on the wall, not just beside it. */
	#landed = false;
	#sinceWet = 0;
	#sinceFade = 0;

	constructor(
		readonly wall: WallSide,
		makeCanvas: MakeCanvas = browserCanvas
	) {
		this.#make = makeCanvas;
		({ w: this.#w, h: this.#h } = WALL_AREAS[wall].px);
		this.#scale = pixelsPerCm(wall);
	}

	get canvas(): HTMLCanvasElement {
		return this.#paint.canvas;
	}
	get wet(): HTMLCanvasElement {
		return this.#wet.canvas;
	}
	get #paint(): Layer {
		return (this.#paintLayer ??= new Layer(this.#make, this.#w, this.#h));
	}
	get #wet(): Layer {
		return (this.#wetLayer ??= new Layer(this.#make, this.#w, this.#h, 4));
	}

	get status(): 'empty' | 'loading' | 'ready' | 'failed' {
		return this.#loading ?? (this.hasPaint ? 'ready' : 'empty');
	}
	get dirty(): boolean {
		// Painting a bare wall and wiping it clean again leaves nothing to save.
		return this.#revision !== this.#savedRevision && (this.hasPaint || this.#savedHasPaint);
	}
	/** The same number always means the same picture. */
	get revision(): number {
		return this.#revision;
	}

	/** Shows saved paint. Never rejects: `status` turns to 'failed', and calling it again retries. */
	async load(url: string): Promise<void> {
		this.end();
		const load = ++this.#loads;
		this.#loading = 'loading';
		try {
			const res = await fetch(url);
			if (!res.ok) throw new Error(`paint: ${res.status}`);
			const picture = await createImageBitmap(await res.blob());
			// A later load took over.
			if (load === this.#loads) {
				this.#restart(picture, ++this.#lastRevision, true);
				this.#loading = null;
			}
			picture.close();
		} catch {
			if (load === this.#loads) this.#loading = 'failed';
		}
	}

	/** Puts the roller down. Paint shows from the first real movement, or as a dab once the roller is lifted. */
	begin(color: string, cm: number, x: number, y: number): void {
		this.end();
		// Painting over a picture that isn't there yet would lose it on the next save.
		if (this.#loading) return;
		this.#live = { color, width: cm * this.#scale, points: [{ x, y }], turns: [0] };
		this.#rolling = false;
		this.#landed = false;
	}

	move(x: number, y: number): void {
		const s = this.#live;
		if (!s) return;
		const { points } = s;
		const last = points[points.length - 1];
		if (last.x === x && last.y === y) return;
		points.push({ x, y });
		let start = points.length - 1;
		if (!this.#rolling) {
			// A trembling finger is still a tap; a stripe this short would be a hairline across the wall.
			const dx = x - points[0].x;
			const dy = y - points[0].y;
			if (Math.hypot(dx, dy) < (DAB_CM / 2) * this.#scale) return;
			this.#rolling = true;
			this.#remember();
			// Only now is it clear which way the stroke sets off.
			const lie = Math.atan2(dy, dx) - Math.PI / 2;
			s.turns = points.map(() => lie);
			start = 1;
		} else {
			const lie = s.turns[start - 1];
			const dx = x - last.x;
			const dy = y - last.y;
			s.turns.push(lie + swing(lie, dx, dy, Math.hypot(dx, dy) / this.#scale));
			start--; // over the last step once more, or a hairline shows where the two meet
		}
		this.#paint.roll(s, start);
		if (this.#reaches(s, start - 1)) this.#land();
		if (this.#landed) this.#moisten(() => this.#wet.roll(s, start));
		this.version++;
	}

	/** Lifts the roller. */
	end(): void {
		const s = this.#live;
		if (!s) return;
		this.#live = null;
		if (this.#rolling) {
			if (!this.#landed) return;
		} else {
			s.points.length = 1;
			if (!this.#reaches(s, 0)) return;
			this.#remember();
			this.#land();
			const height = DAB_CM * this.#scale;
			this.#paint.dab(s, height);
			this.#moisten(() => this.#wet.dab(s, height));
		}
		this.#record({ stroke: s, revision: this.#revision });
		this.version++;
	}

	undo(): void {
		this.end();
		if (this.#loading || !this.#actions.length) return;
		this.#keep();
		if (this.#actions.pop()!.revision === this.#beforeNext) {
			// The usual case, and instant: the newest stroke goes.
			this.#paint.copy(this.#before!.canvas);
		} else {
			this.#paint.wipe();
			if (this.#base) this.#paint.copy(this.#base.canvas);
			for (const a of this.#actions) this.#redo(this.#paint, a);
		}
		const last = this.#actions.at(-1);
		this.#revision = last ? last.revision : this.#baseRevision;
		this.hasPaint = last ? last.stroke !== null : this.#baseHasPaint;
		this.canUndo = this.#actions.length > 0;
		this.#dryNow();
		this.version++;
	}

	/** Back to the ready-made wall. Can be undone. */
	clear(): void {
		this.end();
		if (this.#loading || !this.hasPaint) return;
		this.#keep();
		this.#paint.wipe();
		this.hasPaint = false;
		this.#revision = ++this.#lastRevision;
		this.#record({ stroke: null, revision: this.#revision });
		this.#dryNow();
		this.version++;
	}

	/** Lets wet paint dry for this many seconds; it is matte 1.6 seconds after the last of it went on. */
	dry(seconds: number): void {
		if (!this.drying) return;
		this.#sinceWet += seconds;
		if (this.#sinceWet >= DRY_SECONDS) return this.#dryNow();
		this.#sinceFade += seconds;
		const steps = Math.floor(this.#sinceFade / FADE_EVERY);
		if (!steps) return;
		this.#sinceFade -= steps * FADE_EVERY;
		this.#wet.fade(1 - (1 - FADE) ** steps);
		this.wetVersion++;
	}

	async toBlob(): Promise<Blob> {
		this.end();
		const picture = await createImageBitmap(this.canvas);
		try {
			return await encodeWebp(picture, Math.max(this.#w, this.#h));
		} finally {
			picture.close();
		}
	}

	/** Makes `revision` the saved state. Anything painted since then stays unsaved. */
	markSaved(revision: number, hasPaint: boolean): void {
		this.#savedRevision = revision;
		this.#savedHasPaint = hasPaint;
	}

	/** Goes back to the saved state. False when that picture is no longer held here and has to be loaded. */
	revert(): boolean {
		this.end();
		// Nothing could be painted, so there is nothing to throw away.
		if (this.#loading) return true;
		const revision = this.#savedRevision;
		if (!this.#savedHasPaint) this.#restart(null, revision, false);
		else if (this.#revision === revision) this.#restart(this.canvas, revision, true);
		else if (this.#keptRevision === revision) this.#restart(this.#kept!.canvas, revision, true);
		else {
			// Bare until the load succeeds, so what was thrown away can't be saved.
			this.#restart(null, revision, false);
			return false;
		}
		return true;
	}

	/** Starts afresh from a picture, or a bare wall, as the saved state. */
	#restart(picture: CanvasImageSource | null, revision: number, hasPaint: boolean) {
		this.#actions = [];
		this.canUndo = false;
		if (picture) {
			this.#base ??= new Layer(this.#make, this.#w, this.#h);
			this.#base.copy(picture);
			this.#paint.copy(this.#base.canvas);
		} else {
			this.#base?.wipe();
			this.#paintLayer?.wipe();
		}
		this.#baseHasPaint = hasPaint;
		this.#baseRevision = revision;
		this.#revision = revision;
		this.hasPaint = hasPaint;
		this.markSaved(revision, hasPaint);
		this.#dryNow();
		this.version++;
	}

	/** Before the saved wall changes, keep a copy for `revert`. */
	#keep() {
		if (!this.#savedHasPaint || this.#revision !== this.#savedRevision || this.#keptRevision === this.#revision) return;
		this.#kept ??= new Layer(this.#make, this.#w, this.#h);
		this.#kept.copy(this.canvas);
		this.#keptRevision = this.#revision;
	}

	#remember() {
		this.#keep();
		this.#before ??= new Layer(this.#make, this.#w, this.#h);
		this.#before.copy(this.canvas);
		this.#beforeNext = -1;
	}

	#land() {
		if (this.#landed) return;
		this.#landed = true;
		this.hasPaint = true;
		this.#revision = ++this.#lastRevision;
		this.#beforeNext = this.#revision;
	}

	/** Whether any of the stroke from point `start` on can touch the wall. */
	#reaches({ points, width }: Stroke, start: number): boolean {
		const r = width / 2;
		for (let i = start; i < points.length; i++) {
			const a = points[Math.max(start, i - 1)];
			const b = points[i];
			if (Math.max(a.x, b.x) + r > 0 && Math.min(a.x, b.x) - r < this.#w && Math.max(a.y, b.y) + r > 0 && Math.min(a.y, b.y) - r < this.#h) return true;
		}
		return false;
	}

	/** Adds an undo step; the oldest one beyond the limit becomes part of the base for good. */
	#record(action: Action) {
		this.#actions.push(action);
		this.canUndo = true;
		if (this.#actions.length <= UNDO_STEPS) return;
		const old = this.#actions.shift()!;
		this.#base ??= new Layer(this.#make, this.#w, this.#h);
		this.#redo(this.#base, old);
		this.#baseHasPaint = old.stroke !== null;
		this.#baseRevision = old.revision;
	}

	#redo(layer: Layer, { stroke }: Action) {
		if (!stroke) layer.wipe();
		else if (stroke.points.length === 1) layer.dab(stroke, DAB_CM * this.#scale);
		else layer.roll(stroke);
	}

	#moisten(draw: () => void) {
		if (prefersReducedMotion.current) return;
		draw();
		this.drying = true;
		this.#sinceWet = 0;
		this.wetVersion++;
	}

	#dryNow() {
		if (!this.drying) return;
		this.#wet.wipe();
		this.drying = false;
		this.#sinceFade = 0;
		this.wetVersion++;
	}
}
