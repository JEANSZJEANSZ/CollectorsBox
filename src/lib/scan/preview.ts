import * as THREE from 'three';
import type { Model } from './model';
import type { Soup, Wrap } from './soup';

/** Shows a scan as it came in, before anything has been cut, with what will be cut away as a faint ghost. */

const VERTEX = `
	uniform mat4 turn;
	varying vec3 vAt, vSeen;
	varying vec2 vOn;
	#ifdef TINTED
		attribute vec3 tone;
		varying vec3 vTone;
	#endif
	void main() {
		#ifdef TINTED
			vTone = pow(tone, vec3(2.2));
		#endif
		vOn = uv;
		vAt = (turn * vec4(position, 1.0)).xyz;
		vec4 seen = modelViewMatrix * vec4(vAt, 1.0);
		vSeen = seen.xyz;
		gl_Position = projectionMatrix * seen;
	}`;
const FRAGMENT = `
	uniform sampler2D skin;
	uniform vec3 tint, ring; // the ring: x, z and radius
	uniform float cut, ghost;
	varying vec3 vAt, vSeen;
	varying vec2 vOn;
	#ifdef TINTED
		varying vec3 vTone;
	#endif
	void main() {
		vec3 color = tint;
		#ifdef SKIN
			color *= texture2D(skin, vOn).rgb;
		#endif
		#ifdef TINTED
			color *= vTone;
		#endif
		// A little shading, so shapes without any drawn on them can be read too.
		vec3 way = normalize(cross(dFdx(vSeen), dFdy(vSeen)));
		color *= 0.78 + 0.27 * abs(way.z);
		if (vAt.y < cut || distance(vAt.xz, ring.xy) > ring.z) {
			// One dot in four is left of what goes away.
			vec2 dot = mod(floor(gl_FragCoord.xy / 2.0), 2.0);
			if (ghost < 0.5 || dot.x + dot.y > 0.5) discard;
			color = mix(color, vec3(0.75, 0.32, 0.2), 0.45);
		}
		gl_FragColor = vec4(color, 1.0);
		#include <colorspace_fragment>
	}`;

const WRAPS: Record<Wrap, THREE.Wrapping> = { repeat: THREE.RepeatWrapping, mirror: THREE.MirroredRepeatWrapping, clamp: THREE.ClampToEdgeWrapping };

export class Preview {
	readonly object: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial[]>;
	readonly turn = new THREE.Matrix4();
	readonly ring = new THREE.Vector3(0, 0, Infinity);
	#shared = { turn: { value: this.turn }, ring: { value: this.ring }, cut: { value: -1e9 }, ghost: { value: 0 } };
	#textures: THREE.Texture[];

	constructor({ position, uv, color, index, part, parts, skins }: Soup) {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(position, 3));
		g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
		if (color) g.setAttribute('tone', new THREE.BufferAttribute(color, 3, true));
		g.setIndex(new THREE.BufferAttribute(index, 1));
		for (let from = 0, t = 1; t <= part.length; t++)
			if (t === part.length || part[t] !== part[from]) {
				g.addGroup(from * 3, (t - from) * 3, part[from]);
				from = t;
			}
		this.#textures = skins.map(({ width, height, data, wrapU, wrapV }) => {
			const t = new THREE.DataTexture(new Uint8Array(data.buffer), width, height);
			t.colorSpace = THREE.SRGBColorSpace;
			[t.wrapS, t.wrapT] = [WRAPS[wrapU], WRAPS[wrapV]];
			t.magFilter = THREE.LinearFilter;
			t.minFilter = THREE.LinearMipmapLinearFilter;
			t.generateMipmaps = true;
			t.anisotropy = 4;
			t.needsUpdate = true;
			return t;
		});
		const materials = parts.map(({ skin, color: tint }) => {
			const defines: Record<string, string> = {};
			if (skin >= 0) defines.SKIN = '';
			if (color) defines.TINTED = '';
			return new THREE.ShaderMaterial({
				uniforms: { ...this.#shared, skin: { value: this.#textures[skin] ?? null }, tint: { value: new THREE.Color(...tint) } },
				vertexShader: VERTEX,
				fragmentShader: FRAGMENT,
				defines,
				side: THREE.DoubleSide
			});
		});
		this.object = new THREE.Mesh(g, materials);
		this.object.frustumCulled = false; // the shader moves it
	}

	set cut(height: number) {
		this.#shared.cut.value = Number.isFinite(height) ? height : -1e9;
	}
	/** Whether what goes away is still faintly there. */
	set ghost(on: boolean) {
		this.#shared.ghost.value = on ? 1 : 0;
	}

	dispose() {
		this.object.geometry.dispose();
		for (const m of this.object.material) m.dispose();
		for (const t of this.#textures) t.dispose();
	}
}

/** The finished model, as it will be in the room but in even light. */
export function finished({ geometry, texture }: Model): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
	return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
}
