import { getEnv } from '#lib/server/env';
import { guard, json, requireUser } from '#lib/server/http';
import { createItem, listOwnItems } from '#lib/server/items';
import { parseNewItemMeta, ValidationError } from '#lib/server/validate';
import type { RequestHandler } from './$types';

const MAX_BYTES = 2 * 1024 * 1024;

function imagePart(form: FormData, name: string, required: boolean): File | null {
	const v = form.get(name);
	if (v === null || v === '') {
		if (required) throw new ValidationError(`${name} image is required`);
		return null;
	}
	if (!(v instanceof File)) throw new ValidationError(`${name} must be a file`);
	if (v.type !== 'image/webp') throw new ValidationError(`${name} must be image/webp`);
	if (v.size > MAX_BYTES) throw new ValidationError(`${name} is larger than 2 MB`);
	return v;
}

export const POST: RequestHandler = async ({ request, locals }) => {
	const user = requireUser(locals);
	return guard(async () => {
		let form: FormData;
		try {
			form = await request.formData();
		} catch {
			throw new ValidationError('Expected multipart form data');
		}
		let rawMeta: unknown;
		try {
			rawMeta = JSON.parse(String(form.get('meta') ?? ''));
		} catch {
			throw new ValidationError('meta must be JSON');
		}
		const meta = parseNewItemMeta(rawMeta);
		const front = imagePart(form, 'front', true)!;
		const thumb = imagePart(form, 'thumb', true)!;
		const back = imagePart(form, 'back', meta.hasBack);
		if (back && !meta.hasBack) throw new ValidationError('back sent but hasBack is false');
		const { item, created } = await createItem(getEnv(), user.id, meta, { front, back, thumb });
		return json({ item }, { status: created ? 201 : 200 });
	});
};

export const GET: RequestHandler = async ({ locals }) => {
	const user = requireUser(locals);
	return json({ items: await listOwnItems(getEnv(), user.id) });
};

