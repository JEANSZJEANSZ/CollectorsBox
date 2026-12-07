import { todayIn } from '#lib/shared/dates';
import type { Kind, NewItemMeta, Size, Tag } from '#lib/shared/types';

export interface NewItemInput {
	kind: Kind;
	title: string | null;
	note: string | null;
	tag: Tag;
	isPrivate: boolean;
	size: Size;
	aspect: number;
	outline: [number, number][] | null;
	itemDate?: string;
	hasBack: boolean;
}

export function newItemMeta(input: NewItemInput, now: number = Date.now()): NewItemMeta {
	const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
	return {
		id: crypto.randomUUID(),
		itemDate: input.itemDate ?? todayIn(timezone, now),
		kind: input.kind,
		title: input.title,
		note: input.note,
		tag: input.tag,
		isPrivate: input.isPrivate,
		size: input.size,
		aspect: input.aspect,
		outline: input.outline,
		capturedAt: now,
		timezone,
		hasBack: input.hasBack
	};
}

export function buildItemUpload(
	meta: NewItemMeta,
	files: { front: Blob; back: Blob | null; thumb: Blob }
): FormData {
	const form = new FormData();
	form.set('meta', JSON.stringify(meta));
	form.set('front', files.front, 'front.webp');
	form.set('thumb', files.thumb, 'thumb.webp');
	if (files.back) form.set('back', files.back, 'back.webp');
	return form;
}
