/// <reference types="@cloudflare/workers-types" />

declare global {
	namespace App {
		interface SessionUser {
			id: string;
			displayName: string;
			avatarUrl: string | null;
			timezone: string;
		}
		interface Locals {
			user: SessionUser | null;
			session: { id: string; expiresAt: number } | null;
		}
		interface Platform {
			env: {
				DB: D1Database;
				BUCKET: R2Bucket;
				GOOGLE_CLIENT_ID: string;
				GOOGLE_CLIENT_SECRET: string;
				OWNER_EMAIL: string;
				DEV_LOGIN?: string;
			};
		}
	}
}

export {};
