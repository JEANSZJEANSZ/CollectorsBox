import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec3 } from '#lib/shared/types';

export interface Part {
	geo: THREE.BufferGeometry;
	color: string;
	at?: Vec3;
	rot?: Vec3;
	scale?: Vec3;
}

/**
 * Bakes coloured parts into one geometry, so a whole prop is a single draw call.
 * Use with a material that has `vertexColors`. The part geometries are consumed (disposed).
 */
export function bake(parts: Part[]): THREE.BufferGeometry {
	const m = new THREE.Matrix4();
	const q = new THREE.Quaternion();
	const color = new THREE.Color();
	const ready = parts.map(({ geo, color: hex, at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1] }) => {
		const g = geo.index ? geo.toNonIndexed() : geo.clone();
		geo.dispose();
		g.deleteAttribute('uv');
		g.applyMatrix4(m.compose(new THREE.Vector3(...at), q.setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale)));
		const n = g.getAttribute('position').count;
		const colors = new Float32Array(n * 3);
		color.set(hex);
		for (let i = 0; i < n; i++) color.toArray(colors, i * 3);
		g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
		return g;
	});
	const out = mergeGeometries(ready);
	for (const g of ready) g.dispose();
	return out;
}

/** A canvas texture in sRGB, drawn once by `draw`. */
export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	draw(c.getContext('2d')!);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 4;
	return t;
}
