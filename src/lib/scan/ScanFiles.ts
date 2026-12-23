import { scanUrl, type Scan, type Scans } from '#lib/shared/scans';

/**
 * One person's scanned models: where to get them, and the new ones that aren't on the server yet.
 * Like paint, a new scan is only sent when the whole room is saved, so changing one's mind leaves nothing behind.
 */
export class ScanFiles {
	#ownerId: string;
	#fresh = new Map<string, Uint8Array<ArrayBuffer>>();
	/** Server ids of new scans that have been sent, by the id they had here. */
	#sent = new Map<string, string>();

	constructor(ownerId: string) {
		this.#ownerId = ownerId;
	}

	/** Keeps a new model at hand and gives the id to use until it is saved. */
	keep(glb: Uint8Array<ArrayBuffer>): string {
		const id = crypto.randomUUID();
		this.#fresh.set(id, glb);
		return id;
	}

	/** Names the model itself: the same before and after saving, so the room has no reason to load it again. */
	modelOf(id: string): string {
		for (const [here, there] of this.#sent) if (there === id) return here;
		return id;
	}

	async load(id: string, signal?: AbortSignal): Promise<Uint8Array> {
		const fresh = this.#fresh.get(this.modelOf(id));
		if (fresh) return fresh;
		const res = await fetch(scanUrl(this.#ownerId, id), { signal });
		if (!res.ok) throw new Error(`scan ${res.status}`);
		return new Uint8Array(await res.arrayBuffer());
	}

	/**
	 * Sends the new models and gives the scans with the ids the server knows them by. Rejects if one fails;
	 * trying again only sends what hasn't arrived.
	 */
	async save(scans: Scans): Promise<Scans> {
		const out: Scans = {};
		for (const [slot, scan] of Object.entries(scans) as [keyof Scans, Scan][]) {
			const glb = this.#fresh.get(scan.id);
			let id = this.#sent.get(scan.id);
			if (glb && !id) {
				id = await upload(glb);
				this.#sent.set(scan.id, id);
			}
			out[slot] = { ...scan, id: id ?? scan.id };
		}
		return out;
	}
}

async function upload(glb: Uint8Array<ArrayBuffer>): Promise<string> {
	const res = await fetch('/api/me/scans', {
		method: 'POST',
		headers: { 'content-type': 'model/gltf-binary' },
		body: glb,
		signal: AbortSignal.timeout(60_000)
	});
	if (!res.ok) throw new Error(`scan upload: ${res.status}`);
	return ((await res.json()) as { id: string }).id;
}
