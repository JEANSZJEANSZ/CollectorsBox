import * as THREE from 'three';
import type { WALLS } from '#lib/shared/decor';
import { canvasTexture } from './lowpoly';

type Wall = (typeof WALLS)[keyof typeof WALLS];
/** Size of one repeat on the wall, in cm. */
const TILE = 14;
const PX = 128;

/** One small repeating tile for a patterned wall, or null for a plain one. */
export function wallpaper(wall: Wall, width: number, height: number): THREE.CanvasTexture | null {
	const { pattern, ink } = wall;
	if (!pattern || !ink) return null;
	const t = canvasTexture(PX, PX, (g) => {
		g.fillStyle = wall.color;
		g.fillRect(0, 0, PX, PX);
		g.fillStyle = g.strokeStyle = ink;
		if (pattern === 'stripes') g.fillRect(PX / 4, 0, PX / 2, PX);
		// Two motifs per tile, half a step apart, so the repeat doesn't read as a grid.
		else
			for (const [x, y, flip] of [[32, 32, 1], [96, 96, -1]]) {
				if (pattern === 'dots') {
					g.beginPath();
					g.arc(x, y, 11, 0, Math.PI * 2);
					g.fill();
				} else sprig(g, x, y, flip);
			}
	});
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.repeat.set(width / TILE, height / TILE);
	return t;
}

function sprig(g: CanvasRenderingContext2D, x: number, y: number, flip: number) {
	g.save();
	g.translate(x, y);
	g.scale(flip, 1);
	g.rotate(0.3);
	g.lineWidth = 3;
	g.lineCap = 'round';
	g.beginPath();
	g.moveTo(0, 24);
	g.quadraticCurveTo(-4, 4, 0, -14);
	g.stroke();
	for (const [lx, ly, r] of [[-9, 8, -0.8], [8, 1, 0.8], [-9, -8, -0.8], [1, -20, 0]]) {
		g.beginPath();
		g.ellipse(lx, ly, 5, 10, r, 0, Math.PI * 2);
		g.fill();
	}
	g.restore();
}
