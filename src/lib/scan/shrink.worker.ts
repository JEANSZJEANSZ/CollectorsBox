import type { Soup, Stand } from './soup';
import { NothingLeft, shrink } from './shrink';

self.onmessage = async ({ data }: MessageEvent<{ soup: Soup; stand: Stand }>) => {
	try {
		const done = await shrink(data.soup, data.stand, (step, part) => self.postMessage({ step, part }));
		const { position, normal, uv, index } = done.mesh;
		self.postMessage({ done }, { transfer: [position.buffer, normal.buffer, uv.buffer, index.buffer, done.picture.data.buffer] });
	} catch (e) {
		self.postMessage({ failed: e instanceof NothingLeft ? 'nothing' : String(e) });
	}
};
