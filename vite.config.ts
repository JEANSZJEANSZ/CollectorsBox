import adapter from '@sveltejs/adapter-cloudflare';
import { withPwa } from '@vite-pwa/sveltekit';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	// Pre-bundle what is only loaded when needed, so Vite doesn't re-optimize and reload the page when that first happens.
	optimizeDeps: {
		include: [
			'onnxruntime-web/wasm',
			'three/addons/loaders/GLTFLoader.js',
			'three/addons/loaders/DRACOLoader.js',
			'three/addons/libs/meshopt_decoder.module.js',
			'three/addons/libs/meshopt_simplifier.module.js'
		]
	},
	plugins: [
		withPwa(
			{
				compilerOptions: {
					// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true
				},
				adapter: adapter()
			},
			{
				strategies: 'generateSW',
				registerType: 'autoUpdate',
				injectRegister: false,
				maximumFileSizeToCacheInBytes: 6 * 1024 * 1024, // the 3D scene chunk is about 4.5 MB
				manifest: {
					name: "Collector's Box",
					short_name: "Collector's Box",
					description: 'Keep your small keepsakes on a cozy desk.',
					start_url: '/',
					scope: '/',
					display: 'standalone',
					orientation: 'portrait',
					theme_color: '#3b2a20',
					background_color: '#f3ead8',
					icons: [
						{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
						{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
						{ src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
					]
				},
				generateSW: {
					globPatterns: ['client/**/*.{js,css,ico,png,svg,webp,woff2,bin}', 'client/_app/immutable/assets/webp_enc*.wasm'],
					globIgnores: ['**/draco_*'], // large, and only for bringing in a scan packed that way
					navigateFallback: null, // pages are server-rendered; there is no static shell to fall back to
					globStrict: false, // the app has no prerendered pages
					cleanupOutdatedCaches: true,
					runtimeCaching: [
						// The desk page itself, so it opens offline with the last known state.
						{
							urlPattern: ({ url, request }) => request.mode === 'navigate' && url.pathname === '/',
							handler: 'NetworkFirst',
							options: {
								cacheName: 'cb-pages',
								networkTimeoutSeconds: 3,
								cacheableResponse: { statuses: [200] },
								// An expired session redirects to /login; never keep that as the offline desk.
								plugins: [{ cacheWillUpdate: async ({ response }: { response: Response }) => (response.redirected ? null : response) }]
							}
						},
						{
							urlPattern: ({ url }) => url.pathname.startsWith('/models/') || url.pathname.startsWith('/ort/'),
							handler: 'CacheFirst',
							options: { cacheName: 'cb-model', cacheableResponse: { statuses: [200] } }
						},
						// Own images only: friends' images answer without x-cb-cacheable and are never stored.
						{
							urlPattern: ({ url }) => url.pathname.startsWith('/api/images/'),
							handler: 'CacheFirst',
							options: {
								cacheName: 'cb-own-images',
								cacheableResponse: { statuses: [200], headers: { 'x-cb-cacheable': '1' } },
								expiration: { maxEntries: 500 }
							}
						},
						{
							urlPattern: ({ url, request }) =>
								request.method === 'GET' && (url.pathname === '/api/items' || url.pathname === '/api/me'),
							handler: 'NetworkFirst',
							options: {
								cacheName: 'cb-api',
								networkTimeoutSeconds: 3,
								cacheableResponse: { statuses: [200] }
							}
						}
					]
				}
			}
		)
	],
	test: {
		alias: { 'cloudflare:workers': new URL('./tests/server/cloudflare-workers-stub.ts', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1') },
		projects: [
			{
				extends: true,
				test: {
					name: 'unit',
					environment: 'jsdom',
					include: ['src/**/*.test.ts']
				}
			},
			{
				extends: true,
				test: {
					name: 'server',
					environment: 'node',
					include: ['tests/server/**/*.test.ts'],
					pool: 'forks',
					fileParallelism: false,
					testTimeout: 20000
				}
			}
		]
	}
});
