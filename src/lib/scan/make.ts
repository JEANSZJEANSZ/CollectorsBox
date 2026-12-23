import { encodeWebp } from '#lib/capture/encode';
import { MAX_SCAN_BYTES } from '#lib/shared/scans';
import { writeScan } from './glb';
import { NothingLeft, type Shrunk, type Step } from './shrink';
import type { Soup, Stand } from './soup';

export interface Made {
	glb: Uint8Array<ArrayBuffer>;
	/** Radius of its footprint when it is 1 tall. */
	half: number;
}

/** Shrinks a scan in a worker, so the page keeps moving, and packs what comes out. */
export async function makeScan(soup: Soup, stand: Stand, onstep: (step: Step, part: number) => void, signal: AbortSignal): Promise<Made> {
	const { mesh, picture, half } = await inWorker(soup, stand, onstep, signal);
	for (const quality of [0.86, 0.7, 0.5]) {
		const webp = await encodeWebp(picture, picture.width, quality);
		signal.throwIfAborted();
		const glb = writeScan({ ...mesh, picture: new Uint8Array(await webp.arrayBuffer()) });
		if (glb.length <= MAX_SCAN_BYTES) return { glb, half };
	}
	throw new Error('the scan stays too big');
}

function inWorker(soup: Soup, stand: Stand, onstep: (step: Step, part: number) => void, signal: AbortSignal): Promise<Shrunk> {
	return new Promise((resolve, reject) => {
		signal.throwIfAborted();
		const worker = new Worker(new URL('./shrink.worker.ts', import.meta.url), { type: 'module' });
		const stop = () => {
			worker.terminate();
			signal.removeEventListener('abort', abort);
		};
		const abort = () => {
			stop();
			reject(signal.reason);
		};
		signal.addEventListener('abort', abort);
		worker.onmessage = ({ data }) => {
			if ('step' in data) return onstep(data.step, data.part);
			stop();
			if (data.done) resolve(data.done);
			else reject(data.failed === 'nothing' ? new NothingLeft() : new Error(data.failed));
		};
		worker.onerror = (e) => {
			stop();
			reject(new Error(e.message || 'the worker failed'));
		};
		worker.postMessage({ soup, stand });
	});
}
