import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { pixelsPerCm, WALL_AREAS } from './wall';
import { PaintSession } from './PaintSession.svelte';
import { WallPaint } from './WallPaint.svelte';

const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock('svelte/motion', () => ({ prefersReducedMotion: { get current() { return motion.reduced; } } }));
const encodeWebp = vi.hoisted(() => vi.fn());
vi.mock('#lib/capture/encode', () => ({ encodeWebp }));

/** One thing showing on a canvas: a painted path, a dab, or a loaded picture. */
type Mark = { kind: 'path'; color: string; faces: number[][][] } | { kind: 'dab'; color: string; box: number[] } | { kind: 'picture'; name: string };

/** jsdom has no 2D canvas, so this one keeps a list of what is showing instead of pixels. */
class FakeCanvas {
	marks: Mark[] = [];
	fades: number[] = [];
	fills = 0;
	constructor(
		public width: number,
		public height: number
	) {}
	getContext() {
		// eslint-disable-next-line @typescript-eslint/no-this-alias
		const c = this;
		let faces: number[][][] = [];
		return {
			fillStyle: '',
			globalAlpha: 1,
			globalCompositeOperation: 'source-over',
			setTransform() {},
			beginPath() {
				faces = [];
			},
			moveTo(x: number, y: number) {
				faces.push([[x, y]]);
			},
			lineTo(x: number, y: number) {
				faces.at(-1)!.push([x, y]);
			},
			closePath() {},
			stroke() {},
			fill() {
				c.fills++;
				c.marks.push({ kind: 'path', color: this.fillStyle, faces });
			},
			fillRect(x: number, y: number, w: number, h: number) {
				if (this.globalCompositeOperation === 'destination-out') c.fades.push(this.globalAlpha);
				else c.marks.push({ kind: 'dab', color: this.fillStyle, box: [x, y, w, h] });
			},
			clearRect() {
				c.marks = [];
			},
			drawImage(src: FakeCanvas | { name: string }) {
				if (src instanceof FakeCanvas) c.marks.push(...src.marks);
				else c.marks.push({ kind: 'picture', name: src.name });
			}
		};
	}
}

let made: FakeCanvas[];
const makeCanvas = (w: number, h: number) => {
	const c = new FakeCanvas(w, h);
	made.push(c);
	return c as unknown as HTMLCanvasElement;
};
const newWall = () => new WallPaint('back', makeCanvas);
const marks = (w: WallPaint) => structuredClone((w.canvas as unknown as FakeCanvas).marks);
const RED = '#c9704a';
const BLUE = '#4f7a92';

/** The middle of every band a stroke swept. The wedges for turning start and end on the same point. */
function middles(mark: Mark | undefined) {
	if (mark?.kind !== 'path') throw new Error('not a stroke');
	return mark.faces.filter(([a, b, , d]) => String(a) !== String(b) && String(a) !== String(d)).map(([a, , b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
}
const between = (points: number[][]) => points.slice(1).map((p, i) => [(p[0] + points[i][0]) / 2, (p[1] + points[i][1]) / 2]);
const close = (points: number[][]) => points.map((p) => p.map((n) => expect.closeTo(n, 6)));

function stroke(w: WallPaint, color: string, ...points: [number, number][]) {
	w.begin(color, 18, ...points[0]);
	for (const p of points.slice(1)) w.move(...p);
	w.end();
}

let respond: (url: string, init?: RequestInit) => Response | Promise<Response>;
const requests = vi.fn();
const picture = () => new Response(new Blob(['webp']));

beforeEach(() => {
	made = [];
	motion.reduced = false;
	encodeWebp.mockReset().mockImplementation(async () => new Blob(['webp'], { type: 'image/webp' }));
	respond = picture;
	requests.mockReset();
	vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
		requests(url, init);
		return respond(url, init);
	});
	vi.stubGlobal('createImageBitmap', async () => ({ name: 'saved', width: 1024, height: 917, close() {} }));
});
afterEach(() => vi.unstubAllGlobals());

describe('rolling', () => {
	test('a tap leaves a dab as wide as the roller', () => {
		const w = newWall();
		stroke(w, RED, [300, 200]);
		const s = pixelsPerCm('back');
		expect(marks(w)).toEqual([{ kind: 'dab', color: RED, box: [300 - 9 * s, 200 - 3 * s, 18 * s, 6 * s] }]);
		expect([w.hasPaint, w.dirty, w.canUndo, w.status]).toEqual([true, true, true, 'ready']);
	});

	test('a finger that trembles during a tap still leaves one whole dab', () => {
		const w = newWall();
		stroke(w, RED, [300, 200], [301, 200], [300, 201]);
		expect(marks(w)).toMatchObject([{ kind: 'dab' }]);
	});

	test('a drag draws through the exact points given', () => {
		const w = newWall();
		const points: [number, number][] = [[100.25, 100], [140.5, 103.75], [180, 290.125], [90, 300]];
		stroke(w, RED, ...points);
		// Each piece goes over the step before it once more, so every step but the last comes twice.
		const [a, b, c] = close(between(points));
		expect(marks(w).flatMap(middles)).toEqual([a, a, b, b, c]);
		expect(marks(w).every((m) => m.kind === 'path' && m.color === RED)).toBe(true);
	});

	test('a straight stripe is as wide as the roller, and ends exactly where the pointer did', () => {
		const w = newWall();
		const half = 9 * pixelsPerCm('back') - 0.5; // the other half pixel is outline
		stroke(w, RED, [200, 100], [200, 300], [200, 180]);
		const all = marks(w).flatMap((m) => (m as { faces: number[][][] }).faces).flat();
		const xs = all.map((p) => p[0]);
		const ys = all.map((p) => p[1]);
		// Rolling back up leaves no bulge past the lowest point.
		expect(close([[Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]])).toEqual([[200 - half, 200 + half, 100, 300]]);
	});

	test('a stroke that crosses itself has no holes: every part is wound the same way', () => {
		const w = newWall();
		stroke(w, RED, ...Array.from({ length: 200 }, (_, i): [number, number] => [300 + 60 * Math.cos(i / 7), 300 + 40 * Math.sin(i / 3)]));
		for (const face of marks(w).flatMap((m) => (m as { faces: number[][][] }).faces)) {
			const area = face.reduce((sum, [x, y], i) => sum + x * face[(i + 1) % 4][1] - face[(i + 1) % 4][0] * y, 0);
			expect(area).toBeGreaterThan(-1e-6);
		}
	});

	test('paint shows while the roller is still down, with every bend covered', () => {
		const w = newWall();
		w.begin(RED, 18, 100, 100);
		w.move(150, 100);
		const v = w.version;
		w.move(150, 200);
		// The last piece goes over the step before too, so no seam shows where they meet.
		expect(middles(marks(w).at(-1))).toEqual(close([[125, 100], [150, 150]]));
		expect(w.version).toBeGreaterThan(v);
		expect(w.dirty).toBe(true);
	});

	test('a move costs the same however long the stroke and however many came before', () => {
		const w = newWall();
		for (let i = 0; i < 40; i++) stroke(w, RED, [0, i], [500, i]);
		w.begin(RED, 18, 0, 0);
		for (let i = 1; i < 400; i++) w.move(i * 20, 0);
		const c = w.canvas as unknown as FakeCanvas;
		const before = c.fills;
		w.move(9000, 50);
		expect(c.fills - before).toBe(1);
		expect(middles(c.marks.at(-1))).toHaveLength(2);
	});

	test('a stroke that never touches the wall is not paint', () => {
		const w = newWall();
		stroke(w, RED, [-900, 100], [-800, 300]);
		expect([w.hasPaint, w.dirty, w.canUndo]).toEqual([false, false, false]);
	});

	test('moving or ending without a stroke does nothing', () => {
		const w = newWall();
		w.move(5, 5);
		w.end();
		expect([w.hasPaint, w.version]).toEqual([false, 0]);
	});
});

describe('undo', () => {
	test('undo removes the last stroke only', () => {
		const w = newWall();
		stroke(w, RED, [100, 100], [200, 100]);
		const first = marks(w);
		stroke(w, BLUE, [100, 100], [100, 200]);
		w.undo();
		expect(marks(w)).toEqual(first);
		expect(w.canUndo).toBe(true);
		w.undo();
		expect(marks(w)).toEqual([]);
		expect([w.hasPaint, w.dirty, w.canUndo]).toEqual([false, false, false]);
	});

	test('undoing several strokes in a row leaves the earlier ones exactly where they were', () => {
		const w = newWall();
		const zigzag = Array.from({ length: 80 }, (_, i): [number, number] => [100 + i * 9, 200 + (i % 2) * 40]);
		stroke(w, RED, ...zigzag);
		const drawn = new Set(marks(w).flatMap(middles).map((p) => p.map((n) => n.toFixed(3)).join()));
		stroke(w, BLUE, [100, 100], [200, 100]);
		stroke(w, BLUE, [100, 300], [200, 300]);
		w.undo();
		w.undo(); // this one is redrawn from the stroke's points
		expect(new Set(marks(w).flatMap(middles).map((p) => p.map((n) => n.toFixed(3)).join()))).toEqual(drawn);
		expect(marks(w).every((m) => m.kind === 'path' && m.color === RED)).toBe(true);
	});

	test('undoing a clear brings the paint back', () => {
		const w = newWall();
		stroke(w, RED, [100, 100], [200, 100]);
		const painted = marks(w);
		w.clear();
		expect([marks(w), w.hasPaint, w.canUndo]).toEqual([[], false, true]);
		w.undo();
		expect([marks(w), w.hasPaint]).toEqual([painted, true]);
	});

	test('undo in the middle of a stroke takes that stroke away, and the rest of it is ignored', () => {
		const w = newWall();
		w.begin(RED, 18, 100, 100);
		w.move(200, 100);
		w.undo();
		w.move(300, 100);
		w.end();
		expect([marks(w), w.hasPaint, w.canUndo]).toEqual([[], false, false]);
	});

	test('memory stays bounded: 500 strokes keep 30 steps and a fixed set of canvases', () => {
		const w = newWall();
		for (let i = 0; i < 40; i++) stroke(w, RED, [i, 0], [i, 100]);
		const canvases = made.length;
		for (let i = 40; i < 500; i++) stroke(w, RED, [i, 0], [i, 100]);
		expect(w.canUndo).toBe(true);
		expect(made.length).toBe(canvases);
		let steps = 0;
		while (w.canUndo && steps < 1000) {
			w.undo();
			steps++;
		}
		expect(steps).toBe(30);
		// The older strokes are still on the wall, in order.
		expect(marks(w)).toHaveLength(470);
		expect(middles(marks(w).at(-1))).toEqual(close([[469, 50]]));
		expect([w.hasPaint, w.dirty]).toEqual([true, true]);
	});
});

describe('drying', () => {
	test('wet paint dries to nothing in 1.6 seconds', () => {
		const w = newWall();
		stroke(w, RED, [100, 100], [200, 100]);
		const wet = w.wet as unknown as FakeCanvas;
		expect([wet.width, wet.height]).toEqual([WALL_AREAS.back.px.w / 4, Math.round(WALL_AREAS.back.px.h / 4)]);
		expect(wet.marks.length).toBeGreaterThan(0);
		expect(w.drying).toBe(true);
		for (let i = 0; i < 90; i++) w.dry(1 / 60);
		expect(w.drying).toBe(true);
		// All but gone by the time it is wiped, so nothing jumps.
		expect(wet.fades.reduce((left, a) => left * (1 - a), 1)).toBeLessThan(0.03);
		for (let i = 0; i < 8; i++) w.dry(1 / 60);
		expect([w.drying, wet.marks.length]).toEqual([false, 0]);
		const v = w.wetVersion;
		w.dry(1);
		expect(w.wetVersion).toBe(v);
	});

	test('with reduced motion, paint appears already dry', () => {
		motion.reduced = true;
		const w = newWall();
		stroke(w, RED, [100, 100], [200, 100]);
		expect([w.drying, w.wetVersion, w.hasPaint]).toEqual([false, 0, true]);
	});
});

describe('loading', () => {
	test('painting is refused until saved paint has loaded, and a failed load can be retried', async () => {
		const w = newWall();
		let answer!: (r: Response) => void;
		respond = () => new Promise((r) => (answer = r));
		const loading = w.load('/a.webp');
		expect(w.status).toBe('loading');
		stroke(w, RED, [100, 100], [200, 100]);
		w.clear();
		expect([w.dirty, w.hasPaint, w.canUndo]).toEqual([false, false, false]);

		answer(new Response('', { status: 500 }));
		await loading;
		expect(w.status).toBe('failed');
		stroke(w, RED, [100, 100], [200, 100]);
		w.clear();
		expect([w.dirty, w.hasPaint, w.canUndo]).toEqual([false, false, false]);

		respond = picture;
		await w.load('/a.webp');
		expect([w.status, w.hasPaint, w.dirty, w.canUndo]).toEqual(['ready', true, false, false]);
		stroke(w, RED, [100, 100], [200, 100]);
		expect(marks(w)).toMatchObject([{ kind: 'picture' }, { kind: 'path' }]);
		w.undo();
		expect([marks(w), w.dirty]).toEqual([[{ kind: 'picture', name: 'saved' }], false]);
	});

	test('a lost connection counts as a failed load', async () => {
		respond = () => Promise.reject(new TypeError('offline'));
		const w = newWall();
		await w.load('/a.webp');
		expect(w.status).toBe('failed');
	});
});

describe('session', () => {
	const A = '11111111-1111-4111-8111-111111111111';
	const posts = () => requests.mock.calls.filter(([, init]) => init?.method === 'POST');
	let uploaded: number;

	beforeEach(() => {
		uploaded = 0;
		// Real canvases can't draw in jsdom.
		vi.spyOn(document, 'createElement').mockImplementation((() => new FakeCanvas(0, 0)) as never);
		respond = (_url, init) => (init?.method === 'POST' ? Response.json({ id: `new-${++uploaded}` }) : picture());
	});
	afterEach(() => vi.restoreAllMocks());

	async function session(saved: { back: string | null; side: string | null }) {
		const s = new PaintSession('me', saved);
		await vi.waitFor(() => expect([s.walls.back.status, s.walls.side.status]).not.toContain('loading'));
		return s;
	}

	test('saved paint is loaded for each wall that has some', async () => {
		const s = await session({ back: null, side: A });
		expect(requests.mock.calls.map(([url]) => url)).toEqual([`/api/images/u/me/paint/${A}.webp`]);
		expect([s.walls.back.status, s.walls.side.status, s.dirty]).toEqual(['empty', 'ready', false]);
	});

	test('save uploads only dirty walls', async () => {
		const s = await session({ back: null, side: A });
		stroke(s.walls.back, RED, [100, 100], [200, 100]);
		expect(await s.save()).toEqual({ back: 'new-1', side: A });
		expect(posts()).toHaveLength(1);
		const [url, init] = posts()[0];
		expect(url).toBe('/api/me/paint');
		expect(init.body).toBeInstanceOf(Blob);
	});

	test('a cleared wall saves as null, with no upload', async () => {
		const s = await session({ back: A, side: null });
		s.walls.back.clear();
		expect(await s.save()).toEqual({ back: null, side: null });
		expect(posts()).toHaveLength(0);
	});

	test('a wall whose paint failed to load keeps its saved id, and can be tried again', async () => {
		respond = () => new Response('', { status: 500 });
		const s = await session({ back: A, side: null });
		expect(s.walls.back.status).toBe('failed');
		stroke(s.walls.back, RED, [100, 100], [200, 100]);
		expect([await s.save(), s.dirty]).toEqual([{ back: A, side: null }, false]);
		respond = picture;
		await s.retry();
		expect([s.walls.back.status, s.walls.back.hasPaint]).toEqual(['ready', true]);
	});

	test('a retried save does not upload the same picture twice, but does upload a changed one', async () => {
		const s = await session({ back: null, side: null });
		stroke(s.walls.back, RED, [100, 100], [200, 100]);
		expect((await s.save()).back).toBe('new-1');
		// Saving the decor failed, so `saved` was never called.
		expect(s.dirty).toBe(true);
		expect((await s.save()).back).toBe('new-1');
		expect(posts()).toHaveLength(1);
		stroke(s.walls.back, BLUE, [100, 200], [200, 200]);
		expect((await s.save()).back).toBe('new-2');
		expect(posts()).toHaveLength(2);
	});

	test('when the second wall fails to upload, a retry only sends that one', async () => {
		const s = await session({ back: null, side: null });
		stroke(s.walls.back, RED, [100, 100], [200, 100]);
		stroke(s.walls.side, RED, [100, 100], [200, 100]);
		let n = 0;
		respond = () => (++n === 2 ? new Response('', { status: 500 }) : Response.json({ id: `up-${n}` }));
		await expect(s.save()).rejects.toThrow();
		expect([s.dirty, s.walls.back.hasPaint, s.walls.side.hasPaint]).toEqual([true, true, true]);
		expect(await s.save()).toEqual({ back: 'up-1', side: 'up-3' });
		expect(n).toBe(3);
	});

	test('after saving, nothing is dirty, and paint added while saving still is', async () => {
		const s = await session({ back: null, side: null });
		stroke(s.walls.back, RED, [100, 100], [200, 100]);
		s.saved(await s.save());
		expect(s.dirty).toBe(false);
		stroke(s.walls.back, RED, [100, 200], [200, 200]);
		const paint = await s.save();
		stroke(s.walls.back, RED, [100, 300], [200, 300]);
		s.saved(paint);
		expect(s.dirty).toBe(true);
	});

	test('going back to a picture the server has since deleted uploads it again', async () => {
		const s = await session({ back: null, side: null });
		stroke(s.walls.back, RED, [100, 100], [200, 100]);
		s.saved(await s.save());
		s.walls.back.clear();
		s.saved(await s.save());
		s.walls.back.undo();
		expect((await s.save()).back).toBe('new-2');
	});

	test('discard returns to the last saved state, without the network', async () => {
		const s = await session({ back: A, side: null });
		requests.mockClear();
		const original = marks(s.walls.back);
		stroke(s.walls.back, RED, [100, 100], [200, 100]);
		const saved = marks(s.walls.back);
		s.saved(await s.save());
		requests.mockClear();
		for (let i = 0; i < 40; i++) stroke(s.walls.back, BLUE, [i, 200], [i, 300]);
		stroke(s.walls.side, BLUE, [100, 200], [200, 200]);
		await s.discard();
		expect(marks(s.walls.back)).toEqual(saved);
		expect(saved).not.toEqual(original);
		expect(marks(s.walls.side)).toEqual([]);
		expect([s.dirty, s.walls.back.canUndo, s.walls.back.hasPaint, s.walls.side.hasPaint]).toEqual([false, false, true, false]);
		expect(requests).not.toHaveBeenCalled();
	});

	test('discarding paint added while saving fetches the saved picture, and never leaves the old paint to be saved', async () => {
		const s = await session({ back: null, side: null });
		stroke(s.walls.back, RED, [100, 100], [200, 100]);
		const paint = await s.save();
		stroke(s.walls.back, BLUE, [100, 300], [200, 300]);
		s.saved(paint);
		respond = () => new Response('', { status: 500 });
		await s.discard();
		expect([s.walls.back.status, s.dirty]).toEqual(['failed', false]);
		respond = picture;
		await s.retry();
		expect([marks(s.walls.back), s.dirty]).toEqual([[{ kind: 'picture', name: 'saved' }], false]);
	});

	test('discard while saved paint is failed or loading leaves it alone', async () => {
		respond = () => new Response('', { status: 500 });
		const s = await session({ back: A, side: null });
		await s.discard();
		expect(s.walls.back.status).toBe('failed');
	});

	test('can be created where there is no document', () => {
		vi.stubGlobal('document', undefined);
		const s = new PaintSession('me', { back: A, side: null });
		expect([s.dirty, s.walls.back.hasPaint]).toEqual([false, false]);
		expect(requests).not.toHaveBeenCalled();
	});
});
