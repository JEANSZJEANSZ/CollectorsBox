import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';

type Env = import('../../src/lib/server/env').AppEnv;
let proxy: Awaited<ReturnType<typeof getPlatformProxy<Env>>> | null = null;

/** Fresh in-memory D1 with every migration applied, plus a local R2 bucket. */
export async function getTestEnv(): Promise<Env> {
	if (proxy) await proxy.dispose();
	proxy = await getPlatformProxy<Env>({ persist: false });
	const env = proxy.env;
	(globalThis as Record<string, unknown>).__TEST_ENV__ = env;
	const dir = join(process.cwd(), 'migrations');
	const files = readdirSync(dir)
		.filter((f) => f.endsWith('.sql'))
		.sort();
	await env.DB.exec('PRAGMA foreign_keys = ON;');
	for (const f of files) {
		const sql = readFileSync(join(dir, f), 'utf8');
		for (const stmt of sql.split('--> statement-breakpoint')) {
			const s = stmt.replace(/\s+/g, ' ').trim();
			if (s) await env.DB.exec(s);
		}
	}
	return env;
}

export async function disposeTestEnv(): Promise<void> {
	if (proxy) await proxy.dispose();
	proxy = null;
}
