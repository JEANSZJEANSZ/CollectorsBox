import { error, json } from '@sveltejs/kit';
import { NotFoundError, ValidationError } from './validate';

/** Runs a handler body, mapping our domain errors to HTTP errors. */
export async function guard<T>(fn: () => Promise<T>): Promise<T> {
	try {
		return await fn();
	} catch (e) {
		if (e instanceof ValidationError) error(400, e.message);
		if (e instanceof NotFoundError) error(404, e.message);
		throw e;
	}
}

export function requireUser(locals: App.Locals): App.SessionUser {
	if (!locals.user) error(401, 'Sign in first');
	return locals.user;
}

export { json };
