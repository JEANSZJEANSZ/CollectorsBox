import { afterAll, expect, test } from 'vitest';
import { disposeTestEnv, getTestEnv } from './setup';

afterAll(disposeTestEnv);

test('D1 answers a query', async () => {
	const env = await getTestEnv();
	const r = await env.DB.prepare('select 1 as x').first();
	expect(r).toEqual({ x: 1 });
});

test('R2 round-trips an object', async () => {
	const env = await getTestEnv();
	await env.BUCKET.put('k', 'v');
	expect(await (await env.BUCKET.get('k'))!.text()).toBe('v');
});
