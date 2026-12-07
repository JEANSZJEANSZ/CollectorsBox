import { defineConfig } from '@playwright/test';

const PORT = 4173;

// The service worker only exists in a production build, so this suite runs against `vite preview`.
export default defineConfig({
	testDir: 'e2e',
	testMatch: 'pwa.spec.ts',
	timeout: 90_000,
	expect: { timeout: 20_000 },
	workers: 1,
	use: {
		baseURL: `http://localhost:${PORT}`,
		viewport: { width: 400, height: 800 },
		channel: process.env.PW_CHANNEL ?? 'msedge',
		launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }
	},
	webServer: {
		command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
		url: `http://localhost:${PORT}/login`,
		reuseExistingServer: false,
		timeout: 240_000
	}
});
