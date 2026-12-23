import { getEnv } from '#lib/server/env';
import { guard, json, requireUser } from '#lib/server/http';
import { checkScan, putScan } from '#lib/server/scans';
import { ValidationError } from '#lib/server/validate';
import { MAX_SCAN_BYTES } from '#lib/shared/scans';
import type { RequestHandler } from './$types';

/** Takes one scanned thing as a raw GLB body. It shows once its id is saved in the decor. */
export const POST: RequestHandler = async ({ locals, request }) => {
	const user = requireUser(locals);
	return guard(async () => {
		const tooBig = 'scan is larger than 3 MB';
		// Refuse early when the size is announced; the header can be missing or wrong, so check the bytes too.
		if (Number(request.headers.get('content-length')) > MAX_SCAN_BYTES) throw new ValidationError(tooBig);
		const bytes = await request.arrayBuffer();
		if (bytes.byteLength > MAX_SCAN_BYTES) throw new ValidationError(tooBig);
		checkScan(new Uint8Array(bytes));
		return json({ id: await putScan(getEnv(), user.id, bytes) });
	});
};
