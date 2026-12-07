export class CaptureError extends Error {
	constructor(
		public code: 'unsupported_format' | 'model_unavailable' | 'too_small',
		message: string
	) {
		super(message);
	}
}

export const MESSAGES = {
	unsupported_format: "This photo format can't be opened here. Try a screenshot or a JPEG.",
	too_small: 'This photo is too small. Try getting closer.',
	model_unavailable:
		"Couldn't load the cut-out tool. Check your connection, or use corner crop instead."
} as const;

/** Decodes a photo, honoring EXIF rotation, with the long edge capped at maxEdge. */
export async function decodeImage(file: Blob, maxEdge = 2048): Promise<ImageBitmap> {
	let probe: ImageBitmap;
	try {
		probe = await createImageBitmap(file, { imageOrientation: 'from-image' });
	} catch {
		throw new CaptureError('unsupported_format', MESSAGES.unsupported_format);
	}
	const long = Math.max(probe.width, probe.height);
	if (long < 200) {
		probe.close();
		throw new CaptureError('too_small', MESSAGES.too_small);
	}
	if (long <= maxEdge) return probe;
	const scale = maxEdge / long;
	const resizeWidth = Math.round(probe.width * scale);
	const resizeHeight = Math.round(probe.height * scale);
	probe.close();
	try {
		return await createImageBitmap(file, {
			resizeWidth,
			resizeHeight,
			resizeQuality: 'high',
			imageOrientation: 'from-image'
		});
	} catch {
		throw new CaptureError('unsupported_format', MESSAGES.unsupported_format);
	}
}
