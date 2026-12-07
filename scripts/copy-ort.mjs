// Copies the onnxruntime-web WASM runtime into static/ort so it loads same-origin and can be cached.
import { cpSync, existsSync, mkdirSync } from 'node:fs';

const src = 'node_modules/onnxruntime-web/dist';
if (existsSync(src)) {
	mkdirSync('static/ort', { recursive: true });
	for (const f of ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs']) {
		cpSync(`${src}/${f}`, `static/ort/${f}`);
	}
}
