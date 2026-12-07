import { defineConfig } from '@playwright/test';

const PORT = 5199;

export default defineConfig({
	testDir: 'e2e',
	testIgnore: 'pwa.spec.ts',
	timeout: 60_000,
	expect: { timeout: 20_000 },
	fullyParallel: false,
	workers: 1,
	use: {
		baseURL: `http://localhost:${PORT}`,
		viewport: { width: 400, height: 800 },
		permissions: ['camera'],
		// Uses the Edge/Chrome already on the machine; no browser download needed.
		channel: process.env.PW_CHANNEL ?? 'msedge',
		launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }
	},
	webServer: {
		command: `npx vite dev --port ${PORT} --strictPort --bypass-lock`,
		url: `http://localhost:${PORT}/login`,
		reuseExistingServer: true,
		timeout: 120_000
	}
});
