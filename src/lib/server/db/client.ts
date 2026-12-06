import { drizzle } from 'drizzle-orm/d1';
import type { AppEnv } from '../env';
import * as schema from './schema';

export function getDb(env: Pick<AppEnv, 'DB'>) {
	return drizzle(env.DB, { schema });
}

export type Db = ReturnType<typeof getDb>;
