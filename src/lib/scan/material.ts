import * as THREE from 'three';
import type { Ambience } from '#lib/scene/ambience.svelte.ts';
import { canvasTexture } from '#lib/scene/props/canvasTexture';

/**
 * The rest of the room has its light baked in, with all the soft shade that comes with it. A scan is lit by the
 * live lights, which follow the same clock, and gets back what those leave out: the shade near the floor.
 */
export function scanMaterial(): THREE.MeshLambertMaterial {
	// Scans have holes underneath, so the inside may be seen.
	const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
	material.onBeforeCompile = (shader) => {
		shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = position.y; // every model is 1 tall');
		shader.fragmentShader = shader.fragmentShader
			.replace('#include <common>', '#include <common>\nvarying float vUp;')
			.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(0.55, 1.0, smoothstep(-0.05, 0.4, vUp));');
	};
	return material;
}

/** What the baked light does to a plain white thing in the day, evening and night, next to what the live lights do. */
const CAST = [
	[1, 0.98, 0.94],
	[1, 0.84, 0.68],
	[0.66, 0.7, 0.92]
];

/** Brings a scan into the light of the hour. `color` is its own colour, under any picture. */
export function lightScan(material: THREE.MeshLambertMaterial, { bake }: Pick<Ambience, 'bake'>, color = '#ffffff') {
	const all = bake[0] + bake[1] + bake[2] || 1;
	const [r, g, b] = [0, 1, 2].map((k) => bake.reduce((n, share, i) => n + (share / all) * CAST[i][k], 0));
	material.color.set(color);
	material.color.r *= r;
	material.color.g *= g;
	material.color.b *= b;
}

/** Dark in the middle, gone at the edge. */
export function roundShadow(): THREE.CanvasTexture {
	return canvasTexture(128, 128, (g) => {
		const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
		r.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
		r.addColorStop(0.5, 'rgba(255, 255, 255, 0.7)');
		r.addColorStop(0.72, 'rgba(255, 255, 255, 0.28)');
		r.addColorStop(1, 'rgba(255, 255, 255, 0)');
		g.fillStyle = r;
		g.fillRect(0, 0, 128, 128);
	});
}
