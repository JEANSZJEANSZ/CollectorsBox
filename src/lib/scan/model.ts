import * as THREE from 'three';
import { readScan, type SmallMesh } from './glb';
import type { ScanFiles } from './ScanFiles';

/** A scan ready to be drawn: 1 tall, standing on y = 0. */
export interface Model {
	geometry: THREE.BufferGeometry;
	texture: THREE.Texture | null;
	dispose(): void;
}

export async function loadModel(files: ScanFiles, id: string, signal?: AbortSignal): Promise<Model> {
	return toModel(await files.load(id, signal));
}

export async function toModel(glb: Uint8Array): Promise<Model> {
	const { picture, ...mesh } = readScan(glb);
	const bitmap = await createImageBitmap(new Blob([picture], { type: 'image/webp' }), { colorSpaceConversion: 'none' });
	if (bitmap.width > 2048 || bitmap.height > 2048) {
		bitmap.close();
		throw new Error('the picture is too big');
	}
	const texture = new THREE.Texture(bitmap);
	texture.flipY = false;
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.anisotropy = 4;
	texture.needsUpdate = true;
	const geometry = toGeometry(mesh);
	return {
		geometry,
		texture,
		dispose() {
			geometry.dispose();
			texture.dispose();
			bitmap.close();
		}
	};
}

function toGeometry({ position, normal, uv, index }: SmallMesh): THREE.BufferGeometry {
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.BufferAttribute(position, 3));
	g.setAttribute('normal', new THREE.BufferAttribute(normal, 3, true));
	g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
	g.setIndex(new THREE.BufferAttribute(index, 1));
	g.computeBoundingBox();
	return g;
}

/** A plain brown box, for something that can't be shown right now. `half` is its radius when it is 1 tall. */
export function parcel(half: number): Model {
	const wide = half * Math.SQRT2;
	const geometry = new THREE.BoxGeometry(wide, 1, wide).translate(0, 0.5, 0);
	geometry.computeBoundingBox();
	return { geometry, texture: null, dispose: () => geometry.dispose() };
}
