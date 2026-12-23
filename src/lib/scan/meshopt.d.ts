// three.js ships this part of meshoptimizer, but its types leave it out.
declare module 'three/addons/libs/meshopt_simplifier.module.js' {
	type Result = [index: Uint32Array<ArrayBuffer>, error: number];
	export const MeshoptSimplifier: {
		ready: Promise<void>;
		simplify(index: Uint32Array, position: Float32Array, stride: number, targetIndexCount: number, targetError: number, flags?: ('LockBorder' | 'Prune' | 'Regularize')[]): Result;
		simplifySloppy(index: Uint32Array, position: Float32Array, stride: number, lock: Uint8Array | null, targetIndexCount: number, targetError: number): Result;
	};
}
