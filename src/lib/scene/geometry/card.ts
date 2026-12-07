import * as THREE from 'three';
import type { Vec3 } from '#lib/shared/types';

export const CARD_THICKNESS_CM = 0.08;
export const CUTOUT_DEPTH_CM = 0.3;
export const COLLIDER_MIN_THICKNESS_CM = 0.2;

/**
 * Takes an ExtrudeGeometry (shape in XY, depth along +Z), lays it flat in the XZ plane,
 * centers it, splits it into front / back / edge groups and writes UVs spanning the item.
 */
export function finishFlatGeometry(src: THREE.BufferGeometry): THREE.BufferGeometry {
	const g = src.index ? src.toNonIndexed() : src;
	g.rotateX(-Math.PI / 2); // (x, y, z) -> (x, z, -y): extrude depth becomes +Y
	g.computeBoundingBox();
	const bb = g.boundingBox!;
	g.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -(bb.min.z + bb.max.z) / 2);
	g.computeBoundingBox();
	const b = g.boundingBox!;
	const w = b.max.x - b.min.x || 1;
	const d = b.max.z - b.min.z || 1;

	const pos = g.getAttribute('position');
	const tris = pos.count / 3;
	const buckets: number[][] = [[], [], []]; // front, back, edge
	const a = new THREE.Vector3(),
		bv = new THREE.Vector3(),
		c = new THREE.Vector3(),
		n = new THREE.Vector3();
	for (let t = 0; t < tris; t++) {
		a.fromBufferAttribute(pos, t * 3);
		bv.fromBufferAttribute(pos, t * 3 + 1);
		c.fromBufferAttribute(pos, t * 3 + 2);
		n.subVectors(c, bv).cross(a.clone().sub(bv)).normalize();
		buckets[n.y > 0.3 ? 0 : n.y < -0.3 ? 1 : 2].push(t);
	}
	const newPos = new Float32Array(pos.count * 3);
	const uv = new Float32Array(pos.count * 2);
	let o = 0;
	const groupAt: number[] = [];
	let written = 0;
	for (const bucket of buckets) {
		groupAt.push(written);
		for (const t of bucket) {
			for (let k = 0; k < 3; k++) {
				const i = t * 3 + k;
				const x = pos.getX(i),
					y = pos.getY(i),
					z = pos.getZ(i);
				newPos.set([x, y, z], o * 3);
				const u = (x - b.min.x) / w;
				const v = 1 - (z - b.min.z) / d; // top of the image is the far (-Z) edge
				const isBack = written >= buckets[0].length * 3 && written < (buckets[0].length + buckets[1].length) * 3;
				uv[o * 2] = isBack ? 1 - u : u;
				uv[o * 2 + 1] = v;
				o++;
			}
			written += 3;
		}
	}
	const out = new THREE.BufferGeometry();
	out.setAttribute('position', new THREE.BufferAttribute(newPos, 3));
	out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
	out.computeVertexNormals();
	const counts = buckets.map((x) => x.length * 3);
	let start = 0;
	counts.forEach((count, materialIndex) => {
		if (count > 0) out.addGroup(start, count, materialIndex);
		start += count;
	});
	// Always expose all 3 groups, even when one is empty (a zero-length group is harmless).
	for (let m = 0; m < 3; m++) {
		if (!out.groups.some((x) => x.materialIndex === m)) out.addGroup(start, 0, m);
	}
	out.computeBoundingBox();
	return out;
}

function roundedRect(w: number, h: number, r: number): THREE.Shape {
	const s = new THREE.Shape();
	const x = -w / 2,
		y = -h / 2;
	r = Math.min(r, w / 2, h / 2);
	s.moveTo(x + r, y);
	s.lineTo(x + w - r, y);
	s.quadraticCurveTo(x + w, y, x + w, y + r);
	s.lineTo(x + w, y + h - r);
	s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
	s.lineTo(x + r, y + h);
	s.quadraticCurveTo(x, y + h, x, y + h - r);
	s.lineTo(x, y + r);
	s.quadraticCurveTo(x, y, x + r, y);
	return s;
}

export function buildCardGeometry(
	widthMm: number,
	heightMm: number,
	opts: { cornerRadiusMm?: number; curl?: number } = {}
): THREE.BufferGeometry {
	const w = widthMm / 10,
		h = heightMm / 10;
	const r = (opts.cornerRadiusMm ?? 2) / 10;
	const curl = opts.curl ?? 0.15;
	const ex = new THREE.ExtrudeGeometry(roundedRect(w, h, r), {
		depth: CARD_THICKNESS_CM,
		bevelEnabled: false,
		curveSegments: 4
	});
	const g = finishFlatGeometry(ex);
	if (curl > 0) {
		const pos = g.getAttribute('position');
		const longIsZ = h >= w;
		const half = (longIsZ ? h : w) / 2;
		for (let i = 0; i < pos.count; i++) {
			const s = (longIsZ ? pos.getZ(i) : pos.getX(i)) / half;
			pos.setY(i, pos.getY(i) + curl * 0.4 * s * s);
		}
		g.computeVertexNormals();
		g.computeBoundingBox();
	}
	return g;
}

/** Vertex positions (flat xyz) with thickness clamped to at least COLLIDER_MIN_THICKNESS_CM. */
export function colliderPointsFor(geometry: THREE.BufferGeometry): Float32Array {
	const pos = geometry.getAttribute('position');
	const out = new Float32Array(pos.count * 3);
	let minY = Infinity,
		maxY = -Infinity;
	for (let i = 0; i < pos.count; i++) {
		minY = Math.min(minY, pos.getY(i));
		maxY = Math.max(maxY, pos.getY(i));
	}
	const mid = (minY + maxY) / 2;
	const half = Math.max(maxY - minY, COLLIDER_MIN_THICKNESS_CM) / 2;
	for (let i = 0; i < pos.count; i++) {
		const y = pos.getY(i);
		out[i * 3] = pos.getX(i);
		out[i * 3 + 1] = y >= mid ? mid + half : mid - half;
		out[i * 3 + 2] = pos.getZ(i);
	}
	return out;
}

export function cardHalfExtents(widthMm: number, heightMm: number): Vec3 {
	return [
		widthMm / 20,
		Math.max(CARD_THICKNESS_CM, COLLIDER_MIN_THICKNESS_CM) / 2,
		heightMm / 20
	];
}
