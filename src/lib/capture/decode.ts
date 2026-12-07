export class CaptureError extends Error {
	constructor(
		public code: 'unsupported_format' | 'model_unavailable' | 'too_small' | 'encode_failed',
		message: string
	) {
		super(message);
	}
}

export const MESSAGES = {
	unsupported_format: "This photo format can't be opened here. Try a screenshot or a JPEG.",
	encode_failed: "Couldn't prepare the photo on this phone. Please try again, or update your browser.",
	too_small: 'This photo is too small. Try getting closer.',
	model_unavailable:
		"Couldn't load the cut-out tool. Check your connection, or use corner crop instead."
} as const;

/**
 * Reads the oriented pixel size through an <img> element, so the full-size photo is never
 * held as an ImageBitmap. Returns null when that isn't possible; the caller then falls back.
 */
async function imageSize(file: Blob): Promise<{ width: number; height: number } | null> {
	if (typeof Image === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) return null;
	const url = URL.createObjectURL(file);
	try {
		const img = new Image();
		img.src = url;
		await img.decode();
		if (!img.naturalWidth || !img.naturalHeight) return null;
		return { width: img.naturalWidth, height: img.naturalHeight };
	} catch {
		return null;
	} finally {
		URL.revokeObjectURL(url);
	}
}

/** Decodes a photo, honoring EXIF rotation, with the long edge capped at maxEdge. */
export async function decodeImage(file: Blob, maxEdge = 2048): Promise<ImageBitmap> {
	const size = await imageSize(file);
	if (size) {
		const long = Math.max(size.width, size.height);
		if (long < 200) throw new CaptureError('too_small', MESSAGES.too_small);
		const scale = Math.min(1, maxEdge / long);
		try {
			return await createImageBitmap(
				file,
				scale < 1
					? {
							resizeWidth: Math.round(size.width * scale),
							resizeHeight: Math.round(size.height * scale),
							resizeQuality: 'high',
							imageOrientation: 'from-image'
						}
					: { imageOrientation: 'from-image' }
			);
		} catch {
			throw new CaptureError('unsupported_format', MESSAGES.unsupported_format);
		}
	}
	return decodeViaProbe(file, maxEdge);
}

/** Fallback when the header can't be read cheaply: decode once, then downscale if needed. */
async function decodeViaProbe(file: Blob, maxEdge: number): Promise<ImageBitmap> {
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
