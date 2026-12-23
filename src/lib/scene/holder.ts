import * as THREE from 'three';
import type { PieceId } from '#lib/shared/pieces';

/** One movable piece: the holder stands at its spot, the body is what lifts and sways when it is picked up. */
export interface Holder {
	id: PieceId;
	at: THREE.Group;
	body: THREE.Group;
	shadows: { group: string; mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> }[];
	lift: number;
	/** Seconds since it was put down, for the small bounce. */
	landed: number;
	/** False until it has been put somewhere, so nothing flies in from the middle of the room. */
	settled: boolean;
}
/** Everything that can be moved, for as long as it is there. */
export type Holders = Map<PieceId, Holder>;

export function newHolder(id: PieceId): Holder {
	const holder: Holder = { id, at: new THREE.Group(), body: new THREE.Group(), shadows: [], lift: 0, landed: 9, settled: false };
	holder.at.add(holder.body);
	return holder;
}
