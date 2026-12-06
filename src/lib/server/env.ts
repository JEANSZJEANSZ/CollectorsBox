import { env } from 'cloudflare:workers';

export type AppEnv = {
	DB: D1Database;
	BUCKET: R2Bucket;
	GOOGLE_CLIENT_ID: string;
	GOOGLE_CLIENT_SECRET: string;
	OWNER_EMAIL: string;
	DEV_LOGIN?: string;
};

/** Cloudflare bindings and secrets. Tests alias `cloudflare:workers` to a stub (see vite.config.ts). */
export function getEnv(): AppEnv {
	return env as unknown as AppEnv;
}
