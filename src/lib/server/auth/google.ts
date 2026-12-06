import { Google } from 'arctic';
import type { AppEnv } from '../env';

export const SCOPES = ['openid', 'profile', 'email'];

export function getGoogle(env: AppEnv, origin: string): Google {
	return new Google(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, `${origin}/login/google/callback`);
}
