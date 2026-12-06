/** Stand-in for `cloudflare:workers` in Vitest. Tests put their env on globalThis.__TEST_ENV__. */
export const env = new Proxy(
	{},
	{
		get: (_t, key) => (globalThis as { __TEST_ENV__?: Record<string | symbol, unknown> }).__TEST_ENV__?.[key]
	}
);
