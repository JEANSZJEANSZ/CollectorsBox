import type { Rect } from '../blur';
import type { Pt } from '../homography';
import type { Pixels } from '../warp';

// 8 neighbours, clockwise in image coordinates (y down), starting east.
const DIRS: [number, number][] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

/** Biggest 8-connected blob above threshold: its outer boundary (Moore tracing) and area. */
function traceLargest(
	mask: Uint8ClampedArray,
	w: number,
	h: number,
	threshold: number
): { outline: Pt[]; area: number } | null {
	const label = new Int32Array(w * h);
	let best = { id: 0, area: 0, start: -1 };
	let next = 0;
	const stack: number[] = [];
	for (let i = 0; i < w * h; i++) {
		if (mask[i] < threshold || label[i]) continue;
		const id = ++next;
		let area = 0;
		label[i] = id;
		stack.push(i);
		while (stack.length) {
			const p = stack.pop()!;
			area++;
			const px = p % w;
			const py = (p - px) / w;
			for (const [dx, dy] of DIRS) {
				const x = px + dx;
				const y = py + dy;
				if (x < 0 || y < 0 || x >= w || y >= h) continue;
				const q = y * w + x;
				if (mask[q] >= threshold && !label[q]) {
					label[q] = id;
					stack.push(q);
				}
			}
		}
		if (area > best.area) best = { id, area, start: i };
	}
	if (best.id === 0) return null;

	const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && label[y * w + x] === best.id;
	const sx = best.start % w;
	const sy = (best.start - sx) / w;
	const outline: Pt[] = [{ x: sx, y: sy }];
	let cur = { x: sx, y: sy };
	let back = { x: sx - 1, y: sy }; // the pixel west of the first foreground pixel is background
	let firstNext: Pt | null = null;
	for (let guard = 0; guard < w * h * 8; guard++) {
		const bdir = DIRS.findIndex(([dx, dy]) => cur.x + dx === back.x && cur.y + dy === back.y);
		let found: Pt | null = null;
		let lastBg = back;
		for (let k = 1; k <= 8; k++) {
			const [dx, dy] = DIRS[(bdir + k) % 8];
			const n = { x: cur.x + dx, y: cur.y + dy };
			if (inside(n.x, n.y)) {
				found = n;
				break;
			}
			lastBg = n;
		}
		if (!found) break; // single pixel
		if (firstNext === null) firstNext = found;
		else if (cur.x === sx && cur.y === sy && found.x === firstNext.x && found.y === firstNext.y) break;
		back = lastBg;
		cur = found;
		outline.push(cur);
	}
	if (outline.length > 1) outline.pop(); // closed: last point repeats the start
	return { outline, area: best.area };
}

export function largestOutline(mask: Uint8ClampedArray, w: number, h: number, threshold = 128): Pt[] {
	return traceLargest(mask, w, h, threshold)?.outline ?? [];
}

function perpDist(p: Pt, a: Pt, b: Pt): number {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const len = Math.hypot(dx, dy);
	if (len === 0) return Math.hypot(p.x - a.x, p.y - a.y);
	return Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x) / len;
}

function rdp(pts: Pt[], eps: number): Pt[] {
	if (pts.length < 3) return pts;
	let idx = 0;
	let max = 0;
	for (let i = 1; i < pts.length - 1; i++) {
		const d = perpDist(pts[i], pts[0], pts[pts.length - 1]);
		if (d > max) {
			max = d;
			idx = i;
		}
	}
	if (max <= eps) return [pts[0], pts[pts.length - 1]];
	return [...rdp(pts.slice(0, idx + 1), eps).slice(0, -1), ...rdp(pts.slice(idx), eps)];
}

/** Ramer–Douglas–Peucker on a closed polygon (split at the point farthest from the first). */
export function simplify(points: Pt[], epsilon: number): Pt[] {
	if (points.length < 4) return points;
	let far = 0;
	let max = -1;
	points.forEach((p, i) => {
		const d = Math.hypot(p.x - points[0].x, p.y - points[0].y);
		if (d > max) {
			max = d;
			far = i;
		}
	});
	const a = rdp(points.slice(0, far + 1), epsilon);
	const b = rdp([...points.slice(far), points[0]], epsilon);
	return [...a.slice(0, -1), ...b.slice(0, -1)];
}

export function normalizeOutline(points: Pt[], bbox: Rect): [number, number][] {
	return points.map((p) => [(p.x - bbox.x) / bbox.w, (p.y - bbox.y) / bbox.h]);
}

/** Outline in 0–1 bbox coordinates plus the bbox in pixels; null when no usable subject. */
export function outlineFromMask(
	mask: Uint8ClampedArray,
	w: number,
	h: number
): { outline: [number, number][]; bbox: Rect } | null {
	// Trace on a reduced copy so a 2048 px mask stays fast.
	const s = Math.max(1, Math.ceil(Math.max(w, h) / 512));
	const sw = Math.floor(w / s);
	const sh = Math.floor(h / s);
	const small = new Uint8ClampedArray(sw * sh);
	for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) small[y * sw + x] = mask[y * s * w + x * s];

	const traced = traceLargest(small, sw, sh, 128);
	if (!traced || traced.area / (sw * sh) < 0.02) return null;

	const full = traced.outline.map((p) => ({ x: p.x * s, y: p.y * s }));
	let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
	for (const p of full) {
		minX = Math.min(minX, p.x); minY = Math.min(minY, p.y);
		maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
	}
	const bbox: Rect = { x: minX, y: minY, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY) };
	let eps = Math.max(bbox.w, bbox.h) * 0.015;
	let simple = simplify(full, eps);
	while (simple.length > 128) {
		eps *= 1.3;
		simple = simplify(full, eps);
	}
	if (simple.length < 3) return null;
	return { outline: normalizeOutline(simple, bbox), bbox };
}

/** Copies the bbox region of img with the mask as its alpha channel. */
export function applyMaskAndCrop(img: Pixels, mask: Uint8ClampedArray, bbox: Rect): Pixels {
	const bx = Math.max(0, Math.floor(bbox.x));
	const by = Math.max(0, Math.floor(bbox.y));
	const bw = Math.min(img.width - bx, Math.ceil(bbox.w));
	const bh = Math.min(img.height - by, Math.ceil(bbox.h));
	const data = new Uint8ClampedArray(bw * bh * 4);
	for (let y = 0; y < bh; y++) {
		for (let x = 0; x < bw; x++) {
			const si = (by + y) * img.width + (bx + x);
			data.set(img.data.subarray(si * 4, si * 4 + 3), (y * bw + x) * 4);
			data[(y * bw + x) * 4 + 3] = mask[si];
		}
	}
	return { data, width: bw, height: bh };
}
