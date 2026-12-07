import * as THREE from 'three';
import { CUTOUT_DEPTH_CM, finishFlatGeometry } from './card';

export { CUTOUT_DEPTH_CM };

/** `outline` is in 0..1 image coordinates (y down). */
export function buildCutoutGeometry(
	outline: [number, number][],
	widthMm: number,
	heightMm: number
): THREE.BufferGeometry {
	const w = widthMm / 10,
		h = heightMm / 10;
	const shape = new THREE.Shape(
		outline.map(([px, py]) => new THREE.Vector2((px - 0.5) * w, (0.5 - py) * h))
	);
	const ex = new THREE.ExtrudeGeometry(shape, {
		depth: CUTOUT_DEPTH_CM,
		bevelEnabled: true,
		bevelThickness: 0.03,
		bevelSize: 0.03,
		bevelSegments: 1,
		curveSegments: 1
	});
	return finishFlatGeometry(ex);
}
