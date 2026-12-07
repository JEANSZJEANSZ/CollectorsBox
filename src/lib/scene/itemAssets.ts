import * as THREE from 'three';
import type { ItemDTO } from '#lib/shared/types';
import { PAPER, PAPER_EDGE } from './constants';
import { buildCardGeometry } from './geometry/card';
import { buildCutoutGeometry } from './geometry/cutout';

export function buildItemGeometry(item: Pick<ItemDTO, 'kind' | 'outline' | 'widthMm' | 'heightMm'>) {
	return item.kind === 'cutout' && item.outline && item.outline.length >= 3
		? buildCutoutGeometry(item.outline, item.widthMm, item.heightMm)
		: buildCardGeometry(item.widthMm, item.heightMm);
}

const loader = new THREE.TextureLoader();

/** Materials in group order: front, back, edge. Textures stream in after creation. */
export function buildItemMaterials(
	item: Pick<ItemDTO, 'frontUrl' | 'backUrl'>,
	onTexture?: () => void
) {
	const front = new THREE.MeshStandardMaterial({ color: PAPER, roughness: 0.85 });
	const back = new THREE.MeshStandardMaterial({ color: PAPER, roughness: 0.9 });
	const edge = new THREE.MeshStandardMaterial({ color: PAPER_EDGE, roughness: 0.95 });
	const textures: THREE.Texture[] = [];
	let disposed = false;
	const load = (url: string, mat: THREE.MeshStandardMaterial) =>
		loader.load(
			url,
			(t) => {
				if (disposed) return t.dispose();
				t.colorSpace = THREE.SRGBColorSpace;
				t.anisotropy = 4;
				textures.push(t);
				mat.map = t;
				mat.color.set('#ffffff');
				mat.needsUpdate = true;
				onTexture?.();
			},
			undefined,
			() => {}
		);
	load(item.frontUrl, front);
	if (item.backUrl) load(item.backUrl, back);
	return {
		materials: [front, back, edge],
		dispose() {
			disposed = true;
			for (const m of [front, back, edge]) m.dispose();
			for (const t of textures) t.dispose();
		}
	};
}
