import { getEnv } from '#lib/server/env';
import { guard, json, requireUser } from '#lib/server/http';
import { isWebp, MAX_IMAGE_BYTES } from '#lib/server/images';
import { putPaint } from '#lib/server/paint';
import { ValidationError } from '#lib/server/validate';
import type { RequestHandler } from './$types';

/** Takes one wall's picture as a raw WebP body. It shows once its id is saved in the decor. */
export const POST: RequestHandler = async ({ locals, request }) => {
	const user = requireUser(locals);
	return guard(async () => {
		const tooBig = 'paint is larger than 2 MB';
		// Refuse early when the size is announced; the header can be missing or wrong, so check the bytes too.
		if (Number(request.headers.get('content-length')) > MAX_IMAGE_BYTES) throw new ValidationError(tooBig);
		const bytes = await request.arrayBuffer();
		if (bytes.byteLength > MAX_IMAGE_BYTES) throw new ValidationError(tooBig);
		if (!isWebp(new Uint8Array(bytes))) throw new ValidationError('paint is not a WebP image');
		return json({ id: await putPaint(getEnv(), user.id, bytes) });
	});
};
