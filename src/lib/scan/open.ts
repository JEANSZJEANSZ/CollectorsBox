import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import dracoWasm from 'three/addons/libs/draco/gltf/draco_decoder.wasm?url';
import dracoJs from 'three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { toScreen } from './bake';
import { isGlb, parseGlb, uris } from './glb';
import type { Part, Skin, Soup, Wrap } from './soup';

/** Opening a file from a scanning app. Runs in the page, because reading pictures needs one. */

export const MAX_FILE_MB = 150;

const AGAIN = 'In your scanning app, export it again as GLB.';
const PROBLEMS = {
	'too-big': `This file is over ${MAX_FILE_MB} MB, too much for a phone to work on. Export it again at a lower quality, or with fewer triangles.`,
	splat: `This is a splat: a cloud of coloured dots without a surface, so it can't stand in the room. Scan it again as a mesh (some apps call it object or photo mode) and export that as GLB.`,
	'not-glb': `This isn't a GLB file. ${AGAIN}`,
	damaged: `This file seems to be damaged or incomplete. ${AGAIN}`,
	outside: "This model keeps its pictures in other files, which didn't come along. Export it as GLB, which packs everything into one file.",
	packed: 'This model is packed in a way that can\'t be opened here. Export it again as GLB without texture compression.',
	empty: 'There is no surface in this file. Check in your scanning app that the scan is finished, then export it again as GLB.',
	heavy: "This scan is too detailed for this device. Export it again at a lower quality, or try it on a computer."
};
export type Problem = keyof typeof PROBLEMS;
/** Something about the file the person can do something about; the message says what. */
export class ScanProblem extends Error {
	constructor(readonly problem: Problem) {
		super(PROBLEMS[problem]);
	}
}

export async function openScan(file: Blob & { name?: string }): Promise<Soup> {
	if (file.size > MAX_FILE_MB * 1024 * 1024) throw new ScanProblem('too-big');
	const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
	if (!isGlb(head)) throw new ScanProblem(looksLikeSplat(head, file.name ?? '') ? 'splat' : 'not-glb');
	try {
		return await read(await file.arrayBuffer());
	} catch (e) {
		if (e instanceof ScanProblem) throw e;
		console.error('The scan could not be opened', e);
		// What browsers throw when there is no more memory to be had.
		throw new ScanProblem(e instanceof RangeError || (e instanceof DOMException && e.name === 'NotReadableError') ? 'heavy' : 'damaged');
	}
}

function looksLikeSplat(head: Uint8Array, name: string): boolean {
	const ply = String.fromCharCode(...head.subarray(0, 3)) === 'ply';
	return ply || /\.(ply|spz|splat|ksplat|sog)$/i.test(name);
}

async function read(buffer: ArrayBuffer): Promise<Soup> {
	const { json } = parseGlb(new Uint8Array(buffer));
	const needs = (name: string) => JSON.stringify([json.extensionsUsed, json.extensionsRequired]).includes(name);
	if (needs('gaussian_splatting')) throw new ScanProblem('splat');
	if (needs('KHR_texture_basisu')) throw new ScanProblem('packed');
	// Nothing is ever fetched because a file asks for it.
	if (uris(json).some((uri) => !/^data:/i.test(uri))) throw new ScanProblem('outside');
	const manager = new THREE.LoadingManager();
	manager.setURLModifier((url) => {
		if (/^(blob|data):/i.test(url)) return url;
		throw new ScanProblem('outside');
	});
	const draco = needs('KHR_draco_mesh_compression') ? new DRACOLoader().setDecoderPath({ js: dracoJs, wasm: dracoWasm }) : null;
	const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
	if (draco) loader.setDRACOLoader(draco);
	try {
		const { scene } = await loader.parseAsync(buffer, '');
		try {
			const soup = merge(scene);
			// The loader goes on without a picture it can't read, but a grey thing is not what was scanned.
			if (!soup.skins.length && JSON.stringify(json.materials ?? '').includes('"baseColorTexture"')) throw new ScanProblem('damaged');
			return soup;
		} finally {
			release(scene);
		}
	} finally {
		draco?.dispose();
	}
}

/** Every surface in the file, with its place in the scene worked in. */
function merge(scene: THREE.Object3D): Soup {
	scene.updateMatrixWorld(true);
	const meshes: { mesh: THREE.Mesh; geometry: THREE.BufferGeometry; count: number }[] = [];
	scene.traverse((o) => {
		if (!(o instanceof THREE.Mesh)) return;
		const geometry = o.geometry as THREE.BufferGeometry;
		const position = geometry.getAttribute('position');
		if (!position) return;
		const count = Math.floor((geometry.index?.count ?? position.count) / 3) * 3;
		if (count) meshes.push({ mesh: o, geometry, count });
	});
	const vertices = meshes.reduce((n, { geometry }) => n + geometry.getAttribute('position').count, 0);
	const corners = meshes.reduce((n, { count }) => n + count, 0);
	if (!corners) throw new ScanProblem('empty');

	const looks = new Looks(meshes.flatMap(({ mesh }) => mesh.material));
	const colored = meshes.some(({ mesh, geometry }) => geometry.hasAttribute('color') && [mesh.material].flat().some((m) => m.vertexColors));
	const soup = {
		position: new Float32Array(vertices * 3),
		uv: new Float32Array(vertices * 2),
		color: colored ? new Uint8Array(vertices * 3).fill(255) : null,
		index: new Uint32Array(corners),
		part: new Uint16Array(corners / 3)
	};
	const point = new THREE.Vector3();
	const spot = new THREE.Vector2();
	let v = 0;
	let c = 0;
	for (const { mesh, geometry, count } of meshes) {
		const position = geometry.getAttribute('position');
		const material = [mesh.material].flat()[0];
		const part = looks.of(material);
		const map = Looks.pictureOf(material);
		const uv = map && geometry.getAttribute(map.channel ? `uv${map.channel}` : 'uv');
		if (map && map.matrixAutoUpdate) map.updateMatrix();
		const color = material.vertexColors ? geometry.getAttribute('color') : null;
		for (let i = 0; i < position.count; i++) {
			point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).toArray(soup.position, (v + i) * 3);
			if (uv && map) spot.fromBufferAttribute(uv as THREE.BufferAttribute, i).applyMatrix3(map.matrix).toArray(soup.uv, (v + i) * 2);
			if (color && soup.color) for (let k = 0; k < 3; k++) soup.color[(v + i) * 3 + k] = Math.round(toScreen(Math.min(1, Math.max(0, color.getComponent(i, k)))));
		}
		// A mirrored part would be inside out.
		const flip = mesh.matrixWorld.determinant() < 0;
		const { index } = geometry;
		for (let i = 0; i < count; i++) {
			const from = flip && i % 3 ? i - (i % 3) + (3 - (i % 3)) : i;
			soup.index[c + i] = v + (index ? index.getX(from) : from);
		}
		soup.part.fill(part, c / 3, (c + count) / 3);
		v += position.count;
		c += count;
	}
	for (const n of soup.position) if (!Number.isFinite(n)) throw new ScanProblem('damaged');
	for (const n of soup.index) if (n >= vertices) throw new ScanProblem('damaged');
	return { ...soup, parts: looks.parts, skins: looks.skins() };
}

type Material = THREE.Material & { color?: THREE.Color; map?: THREE.Texture | null; emissive?: THREE.Color; emissiveMap?: THREE.Texture | null };

/** What the materials of a file look like, without shine, bumps and everything else. */
class Looks {
	parts: Part[] = [];
	#known = new Map<Material, number>();
	#maps: THREE.Texture[] = [];

	constructor(materials: Material[]) {
		for (const m of new Set(materials)) {
			const map = Looks.pictureOf(m);
			if (map && !this.#maps.includes(map)) this.#maps.push(map);
			// Some apps make the scan glow with its own picture, so that no light changes it.
			const tint = map && map === m.emissiveMap ? m.emissive : m.color;
			this.#known.set(m, this.parts.push({ skin: map ? this.#maps.indexOf(map) : -1, color: tint ? [tint.r, tint.g, tint.b] : [1, 1, 1] }) - 1);
		}
	}

	static pictureOf(m: Material): THREE.Texture | null {
		return m.map ?? m.emissiveMap ?? null;
	}
	of(material: Material): number {
		return this.#known.get(material)!;
	}
	/** The pictures as pixels, no larger than the finished picture can show. */
	skins(): Skin[] {
		const n = this.#maps.length;
		const most = n <= 1 ? 2048 : n <= 4 ? 1024 : n <= 16 ? 512 : 256;
		return this.#maps.map((map) => {
			const image = map.image as (ImageBitmap | HTMLImageElement) | undefined;
			if (!image?.width) throw new ScanProblem('damaged');
			const scale = Math.min(1, most / Math.max(image.width, image.height));
			const canvas = document.createElement('canvas');
			canvas.width = Math.max(1, Math.round(image.width * scale));
			canvas.height = Math.max(1, Math.round(image.height * scale));
			const g = canvas.getContext('2d', { willReadFrequently: true, alpha: false });
			if (!g) throw new ScanProblem('heavy');
			g.imageSmoothingQuality = 'high';
			g.drawImage(image, 0, 0, canvas.width, canvas.height);
			const { width, height } = canvas;
			const { data } = g.getImageData(0, 0, width, height);
			canvas.width = canvas.height = 0; // Safari holds on to canvases for a while otherwise
			return { width, height, data: data as Skin['data'], wrapU: wrapOf(map.wrapS), wrapV: wrapOf(map.wrapT) };
		});
	}
}

const wrapOf = (wrap: THREE.Wrapping): Wrap => (wrap === THREE.RepeatWrapping ? 'repeat' : wrap === THREE.MirroredRepeatWrapping ? 'mirror' : 'clamp');

function release(scene: THREE.Object3D) {
	scene.traverse((o) => {
		if (!(o instanceof THREE.Mesh)) return;
		o.geometry.dispose();
		for (const m of [o.material].flat() as Material[]) {
			for (const t of Object.values(m)) {
				if (!(t instanceof THREE.Texture)) continue;
				if (typeof ImageBitmap !== 'undefined' && t.image instanceof ImageBitmap) t.image.close();
				t.dispose();
			}
			m.dispose();
		}
	});
}
