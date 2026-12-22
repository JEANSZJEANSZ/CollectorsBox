import * as THREE from 'three';
import { canvasTexture } from './lowpoly';

/** Small repeatable random numbers, so the grain looks the same on every visit. */
function seeded(seed: number) {
	return () => {
		seed = (seed * 16807) % 2147483647;
		return seed / 2147483647;
	};
}

/**
 * Near-white wood boards to multiply with a wood colour. Boards run left to right.
 * `boards` is how many are stacked from top to bottom; `joints` adds end seams, for floors.
 */
export function boardTexture(boards: number, seed: number, joints = false): THREE.CanvasTexture {
	const W = 1024;
	const H = 512;
	const rand = seeded(seed);
	const t = canvasTexture(W, H, (g) => {
		const h = H / boards;
		for (let b = 0; b < boards; b++) {
			const y0 = b * h;
			g.save();
			g.beginPath();
			g.rect(0, y0, W, h);
			g.clip();
			const tone = 226 + rand() * 29;
			g.fillStyle = `rgb(${tone}, ${tone - 5}, ${tone - 12})`;
			g.fillRect(0, y0, W, h);
			// Long wavy grain; whole sine periods, so the texture repeats without a seam.
			for (let i = 0; i < h / 5; i++) {
				const y = y0 + rand() * h;
				const amp = 1 + rand() * 4;
				const phase = rand() * Math.PI * 2;
				const waves = 1 + Math.floor(rand() * 2);
				g.strokeStyle = `rgba(96, 52, 22, ${0.05 + rand() * 0.13})`;
				g.lineWidth = 0.8 + rand() * 2.4;
				g.beginPath();
				for (let x = 0; x <= W; x += 16) g.lineTo(x, y + amp * Math.sin((x / W) * Math.PI * 2 * waves + phase));
				g.stroke();
			}
			// A knot here and there.
			if (rand() > 0.45) {
				const kx = 80 + rand() * (W - 160);
				const ky = y0 + h * (0.35 + rand() * 0.3);
				for (let r = 4; r > 0; r--) {
					g.strokeStyle = `rgba(90, 46, 18, ${0.1 + (4 - r) * 0.05})`;
					g.lineWidth = 2;
					g.beginPath();
					g.ellipse(kx, ky, r * 6, r * 2.6, 0, 0, Math.PI * 2);
					g.stroke();
				}
			}
			g.fillStyle = 'rgba(60, 30, 12, 0.42)';
			g.fillRect(0, y0 + h - 2.5, W, 2.5);
			if (joints) g.fillRect(((b * 0.37 + 0.12) % 1) * W, y0, 3, h);
			g.restore();
		}
	});
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	return t;
}

/** Near-white vertical wall panelling to multiply with a paint colour: one board per repeat. */
export function panelTexture(): THREE.CanvasTexture {
	const t = canvasTexture(64, 16, (g) => {
		g.fillStyle = '#fffaf0';
		g.fillRect(0, 0, 64, 16);
		g.fillStyle = 'rgba(80, 55, 35, 0.34)';
		g.fillRect(0, 0, 3, 16);
		g.fillStyle = 'rgba(80, 55, 35, 0.12)';
		g.fillRect(3, 0, 4, 16);
	});
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	return t;
}

/** A soft round glow, bright in the middle and gone at the edge. */
export function glowTexture(): THREE.CanvasTexture {
	return canvasTexture(128, 128, (g) => {
		const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
		r.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
		r.addColorStop(0.25, 'rgba(255, 255, 255, 0.36)');
		r.addColorStop(0.6, 'rgba(255, 255, 255, 0.08)');
		r.addColorStop(1, 'rgba(255, 255, 255, 0)');
		g.fillStyle = r;
		g.fillRect(0, 0, 128, 128);
	});
}
