import { gunzipSync } from 'three/addons/libs/fflate.module.js';
import * as THREE from 'three';
import { WALL_AREAS, type WallPaintView } from '#lib/paint/wall';
import type { WallSide } from '#lib/shared/decor';
import aColor from './a-color.webp?url';
import aDay from './a-day.webp?url';
import aGold from './a-gold.webp?url';
import aNight from './a-night.webp?url';
import bColor from './b-color.webp?url';
import bDay from './b-day.webp?url';
import bGold from './b-gold.webp?url';
import bNight from './b-night.webp?url';
import cColor from './c-color.webp?url';
import cDay from './c-day.webp?url';
import cGold from './c-gold.webp?url';
import cNight from './c-night.webp?url';
import roomUrl from './room.bin?url';
import shadowsUrl from './shadows.webp?url';

/**
 * The studio, modelled and lit in Blender (art/room). Colour and light are stored apart, so walls and
 * wood can be recoloured, and light is stored for three times of day that the clock blends between.
 */

const ATLAS = { a: [aColor, aDay, aGold, aNight], b: [bColor, bDay, bGold, bNight], c: [cColor, cDay, cGold, cNight] };

/** What can be recoloured. The empty string is everything that keeps its own colour. */
export type Tint = '' | 'wood' | 'wall' | 'side' | 'shade' | 'bulb' | 'fairy' | 'glass';
interface PartInfo {
	group: string;
	tint: Tint;
	atlas: 'a' | 'b' | 'c' | null;
	vertices: number;
	count: number;
	wide: boolean;
	position: number;
	index: number;
	uv?: number;
	/** Colour, then light for each time. */
	colors?: number[];
	/** Other colours for the same thing: the cat's coats. */
	coats?: Record<string, number>;
}
export interface StudioPart {
	group: string;
	tint: Tint;
	mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
	/** Puts on another coat; an unknown one is the coat it was modelled in. */
	wear?(coat: string): void;
}
export interface Studio {
	parts: StudioPart[];
	/** Where each movable piece was modelled, by group. */
	anchors: Record<string, [number, number, number]>;
	/** A new mesh with the soft shadow of one group: flat on the floor, or upright for a wall. */
	shadow(group: string, upright: boolean): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
	/** Strength of the stored day, golden hour and night light. */
	mix: THREE.Vector3;
	dispose(): void;
}

/** Colours the room was baked with; a chosen colour is applied relative to these. */
export const BAKED = { wood: '#d9b07c', wall: '#efe4cf', side: '#c4cda8', shade: '#f3d9a4' } as const;

const VERTEX = `
	varying vec3 vWorld;
	#ifdef ATLAS
		varying vec2 vAt;
	#else
		attribute vec3 tone, lightDay, lightGold, lightNight;
		uniform vec3 mixOf;
		varying vec3 vTone, vLight;
	#endif
	void main() {
		#ifdef ATLAS
			vAt = uv;
		#else
			vTone = pow(tone, vec3(2.2));
			vLight = lightDay * lightDay * mixOf.x + lightGold * lightGold * mixOf.y + lightNight * lightNight * mixOf.z;
		#endif
		vec4 world = modelMatrix * vec4(position, 1.0);
		vWorld = world.xyz;
		gl_Position = projectionMatrix * viewMatrix * world;
	}`;
const FRAGMENT = `
	uniform vec3 tint, glow;
	uniform float power, solid;
	varying vec3 vWorld;
	#ifdef ATLAS
		uniform sampler2D tones, day, gold, night;
		uniform vec3 mixOf;
		varying vec2 vAt;
		vec3 stored(sampler2D t) { vec3 v = texture2D(t, vAt).rgb; return v * v; }
	#else
		varying vec3 vTone, vLight;
	#endif
	#ifdef PAPER
		uniform sampler2D paper;
	#endif
	#ifdef PAINT
		uniform sampler2D paint, wet;
		uniform vec3 baked;
		uniform vec4 area; // start, length, top, height
		uniform float plane;
		float speck(vec2 p) {
			p = fract(p * vec2(0.1031, 0.1137));
			p += dot(p, p.yx + 33.33);
			return fract((p.x + p.y) * p.x);
		}
		float streaks(vec2 p) {
			vec2 i = floor(p), f = fract(p);
			f = f * f * (3.0 - 2.0 * f);
			return mix(mix(speck(i), speck(i + vec2(1, 0)), f.x), mix(speck(i + vec2(0, 1)), speck(i + vec2(1, 1)), f.x), f.y);
		}
	#endif
	void main() {
		#ifdef ATLAS
			vec3 tone = texture2D(tones, vAt).rgb;
			vec3 light = stored(day) * mixOf.x + stored(gold) * mixOf.y + stored(night) * mixOf.z;
		#else
			vec3 tone = vTone;
			vec3 light = vLight;
		#endif
		vec3 color = tint;
		#ifdef PAPER
			color *= texture2D(paper, vWorld.xy / 14.0).rgb;
		#endif
		#ifdef PAINT
			// PAINT names the two axes to read: along the wall, then out from it.
			vec2 spot = vWorld.PAINT;
			vec2 on = vec2((spot.x - area.x) / area.y, (area.z - vWorld.y) / area.w);
			vec4 p = texture2D(paint, on);
			// The picture holds screen colours already multiplied by alpha; undo that to get true light, or edges go dark.
			p.rgb = sRGBTransferEOTF(vec4(min(p.rgb / max(p.a, 0.001), 1.0), 1.0)).rgb * p.a;
			float damp = texture2D(wet, on).a;
			// The roller's fine streaks, gone before they get smaller than a pixel and shimmer.
			vec2 fine = vec2(spot.x * 2.2, vWorld.y * 0.12);
			float grain = 1.0 + (streaks(fine) - 0.5) * 0.06 * (1.0 - smoothstep(0.4, 1.0, fwidth(fine.x)));
			// Only the face towards the room, not the wall's cut edges or back.
			p *= step(abs(spot.y - plane), 1.0);
			color = color * (1.0 - p.a) + p.rgb / baked * grain * (1.0 - 0.14 * damp);
		#endif
		gl_FragColor = vec4(tone * color * light * power + (gl_FrontFacing ? glow : glow * 2.2), solid);
		#include <tonemapping_fragment>
		#include <colorspace_fragment>
	}`;

async function picture(url: string, color: boolean): Promise<THREE.Texture> {
	const t = await new THREE.TextureLoader().loadAsync(url);
	t.flipY = false;
	t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
	t.anisotropy = color ? 8 : 2;
	return t;
}

/** One wall's paint, laid over that wall's own colour and lit by the same stored light. */
export class PaintLayer {
	#paint: THREE.CanvasTexture | null = null;
	#wet: THREE.CanvasTexture | null = null;
	#walls: THREE.ShaderMaterial[];
	#side: WallSide;
	#view: WallPaintView;

	constructor(side: WallSide, view: WallPaintView, parts: StudioPart[]) {
		this.#side = side;
		this.#view = view;
		this.#walls = parts.filter((p) => p.tint === (side === 'back' ? 'wall' : 'side')).map((p) => p.mesh.material);
	}

	/** The wall's shader only knows about paint while there is some, so a bare wall looks and costs the same as ever. */
	show(on: boolean) {
		const { from, to, top, bottom, at } = WALL_AREAS[this.#side];
		if (on && !this.#paint) {
			this.#paint = layerTexture(this.#view.canvas);
			this.#paint.generateMipmaps = true;
			this.#paint.minFilter = THREE.LinearMipmapLinearFilter;
			this.#paint.anisotropy = 8;
			this.#wet = layerTexture(this.#view.wet);
		}
		for (const m of this.#walls) {
			if (on) {
				m.uniforms.paint = { value: this.#paint };
				m.uniforms.wet = { value: this.#wet };
				m.uniforms.baked = { value: new THREE.Color(BAKED[this.#side === 'back' ? 'wall' : 'side']) };
				m.uniforms.area = { value: new THREE.Vector4(from, to - from, top, top - bottom) };
				m.uniforms.plane = { value: at };
			}
			if ('PAINT' in m.defines === on) continue;
			if (on) m.defines.PAINT = this.#side === 'back' ? 'xz' : 'zx';
			else delete m.defines.PAINT;
			m.needsUpdate = true;
		}
	}

	/** Sends a picture that has changed to the graphics card again. */
	changed(what: 'paint' | 'wet') {
		const t = what === 'paint' ? this.#paint : this.#wet;
		if (t) t.needsUpdate = true;
	}

	dispose() {
		this.show(false);
		this.#paint?.dispose();
		this.#wet?.dispose();
	}
}

function layerTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
	const t = new THREE.CanvasTexture(canvas);
	t.flipY = false; // the top of the wall is the top of the picture
	t.premultiplyAlpha = true; // see-through pixels have no colour of their own to bleed into edges
	t.colorSpace = THREE.NoColorSpace; // the shader does it: colours have to be separated from alpha first
	t.generateMipmaps = false;
	t.minFilter = THREE.LinearFilter;
	return t;
}

/** Brightness that matches the approved pictures of the room. */
const EXPOSURE = 1.6;

export async function loadStudio(): Promise<Studio> {
	const [packed, a, b, c, shadows] = await Promise.all([
		fetch(roomUrl).then((r) => {
			if (!r.ok) throw new Error(`room ${r.status}`);
			return r.arrayBuffer();
		}),
		Promise.all(ATLAS.a.map((url, i) => picture(url, i === 0))),
		Promise.all(ATLAS.b.map((url, i) => picture(url, i === 0))),
		Promise.all(ATLAS.c.map((url, i) => picture(url, i === 0))),
		picture(shadowsUrl, false)
	]);
	const bytes = new Uint8Array(packed);
	// Some servers unpack gzip on the way; then it arrives ready to read.
	const data = bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes;
	const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
	const length = new DataView(buffer).getUint32(0, true);
	const info = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length))) as {
		origin: [number, number, number];
		span: number;
		limit: number;
		parts: PartInfo[];
		pieces: Record<string, { at: [number, number, number]; width: number; cell: [number, number] }>;
		grid: [columns: number, rows: number];
	};
	const start = 4 + length;
	const mix = new THREE.Vector3(1, 0, 0);
	const shared = { mixOf: { value: mix }, power: { value: info.limit * EXPOSURE } };
	const atlases = { a, b, c };

	const parts = info.parts.map((p): StudioPart => {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Uint16Array(buffer, start + p.position, p.vertices * 4), 4), 3, 0, true));
		const Index = p.wide ? Uint32Array : Uint16Array;
		g.setIndex(new THREE.BufferAttribute(new Index(buffer, start + p.index, p.count), 1));
		const uniforms: Record<string, THREE.IUniform> = { ...shared, tint: { value: new THREE.Color(1, 1, 1) }, glow: { value: new THREE.Color(0, 0, 0) }, solid: { value: p.tint === 'glass' ? 0.16 : 1 }, paper: { value: null } };
		let wear: StudioPart['wear'];
		if (p.atlas) {
			g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buffer, start + p.uv!, p.vertices * 2), 2, true));
			const [tones, day, gold, night] = atlases[p.atlas];
			Object.assign(uniforms, { tones: { value: tones }, day: { value: day }, gold: { value: gold }, night: { value: night } });
		} else {
			['tone', 'lightDay', 'lightGold', 'lightNight'].forEach((name, i) =>
				g.setAttribute(name, new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Uint8Array(buffer, start + p.colors![i], p.vertices * 4), 4), 3, 0, true))
			);
			if (p.coats) {
				const bytes = (at: number) => new Uint8Array(buffer, start + at, p.vertices * 4);
				const tone = new THREE.InterleavedBuffer(bytes(p.colors![0]).slice(), 4);
				g.setAttribute('tone', new THREE.InterleavedBufferAttribute(tone, 3, 0, true));
				wear = (coat) => {
					tone.array.set(bytes(p.coats![coat] ?? p.colors![0]));
					tone.needsUpdate = true;
				};
			}
		}
		const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: p.atlas ? { ATLAS: '' } : {}, side: THREE.DoubleSide });
		if (p.tint === 'glass') Object.assign(material, { transparent: true, depthWrite: false });
		const mesh = new THREE.Mesh(g, material);
		mesh.position.fromArray(info.origin);
		mesh.scale.setScalar(info.span);
		mesh.raycast = () => {}; // taps go to the boxes and keepsakes
		return { group: p.group, tint: p.tint, mesh, wear };
	});
	return {
		parts,
		anchors: Object.fromEntries(Object.entries(info.pieces).map(([group, p]) => [group, p.at])),
		shadow(group, upright) {
			const { width, cell } = info.pieces[group];
			const [columns, rows] = info.grid;
			const plane = new THREE.PlaneGeometry(width, width);
			if (!upright) plane.rotateX(-Math.PI / 2);
			const { uv } = plane.attributes;
			for (let i = 0; i < uv.count; i++) uv.setXY(i, (cell[0] + uv.getX(i)) / columns, (cell[1] + 1 - uv.getY(i)) / rows);
			const mesh = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ alphaMap: shadows, color: '#2a1408', transparent: true, depthWrite: false }));
			mesh.raycast = () => {};
			return mesh;
		},
		mix,
		dispose() {
			for (const { mesh } of parts) {
				mesh.geometry.dispose();
				mesh.material.dispose();
			}
			for (const t of [...a, ...b, ...c, shadows]) t.dispose();
		}
	};
}

/** The colour to multiply a baked colour by, so that it comes out as `wanted`. */
export function relativeTint(wanted: string, baked: string, out = new THREE.Color()): THREE.Color {
	const from = new THREE.Color(baked);
	out.set(wanted);
	return out.setRGB(out.r / from.r, out.g / from.g, out.b / from.b);
}
