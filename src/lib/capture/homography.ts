export type Pt = { x: number; y: number };

/** 3x3 homography (row-major, h[8] = 1) mapping src[i] -> dst[i] for four point pairs. */
export function computeHomography(src: Pt[], dst: Pt[]): number[] {
	const A: number[][] = [];
	for (let i = 0; i < 4; i++) {
		const { x, y } = src[i];
		const { x: u, y: v } = dst[i];
		A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
		A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
	}
	// Gaussian elimination with partial pivoting on the 8x9 augmented matrix.
	for (let c = 0; c < 8; c++) {
		let p = c;
		for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
		[A[c], A[p]] = [A[p], A[c]];
		for (let r = c + 1; r < 8; r++) {
			const f = A[r][c] / A[c][c];
			for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k];
		}
	}
	const h = new Array<number>(9).fill(1);
	for (let r = 7; r >= 0; r--) {
		let s = A[r][8];
		for (let k = r + 1; k < 8; k++) s -= A[r][k] * h[k];
		h[r] = s / A[r][r];
	}
	return h;
}

export function applyHomography(h: number[], p: Pt): Pt {
	const w = h[6] * p.x + h[7] * p.y + h[8];
	return { x: (h[0] * p.x + h[1] * p.y + h[2]) / w, y: (h[3] * p.x + h[4] * p.y + h[5]) / w };
}

export function invert3(m: number[]): number[] {
	const [a, b, c, d, e, f, g, h, i] = m;
	const A = e * i - f * h;
	const B = -(d * i - f * g);
	const C = d * h - e * g;
	const det = a * A + b * B + c * C;
	return [
		A / det, -(b * i - c * h) / det, (b * f - c * e) / det,
		B / det, (a * i - c * g) / det, -(a * f - c * d) / det,
		C / det, -(a * h - b * g) / det, (a * e - b * d) / det
	];
}
