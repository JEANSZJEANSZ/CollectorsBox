import type * as THREE from 'three';
import { canvasTexture } from './canvasTexture';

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
