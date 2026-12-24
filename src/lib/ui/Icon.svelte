<script lang="ts" module>
	export type IconName = 'close' | 'chevron-left' | 'chevron-right' | 'trash' | 'users' | 'camera' | 'copy' | 'share' | 'arrow-left' | 'image' | 'scissors' | 'undo' | 'brush' | 'home' | 'roller' | 'turn' | 'chair' | 'basket' | 'rotate-left' | 'rotate-right' | 'search' | 'zoom-out' | 'sound' | 'sound-off' | 'scan' | 'file' | 'pencil' | 'chevron-up' | 'chevron-down' | 'tip-forward' | 'tip-side';
</script>

<script lang="ts">
	let { name, size = 20 }: { name: IconName; size?: number } = $props();
</script>

<!-- Hand-drawn 24px stroke icons; colour follows the surrounding text (currentColor). -->
<svg
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="2"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	focusable="false"
>
	{#if name === 'close'}
		<path d="M6 6l12 12M18 6L6 18" />
	{:else if name === 'chevron-left'}
		<path d="M15 5l-7 7 7 7" />
	{:else if name === 'chevron-right'}
		<path d="M9 5l7 7-7 7" />
	{:else if name === 'trash'}
		<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
	{:else if name === 'users'}
		<circle cx="9" cy="8" r="3.5" />
		<path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6" />
		<circle cx="17" cy="9" r="2.6" />
		<path d="M17 14c2.8 0 4.5 2 4.5 5" />
	{:else if name === 'camera'}
		<path d="M4 8h3l2-3h6l2 3h3v11H4z" />
		<circle cx="12" cy="13" r="3.5" />
	{:else if name === 'copy'}
		<rect x="9" y="9" width="11" height="11" rx="2" />
		<path d="M5 15V6a2 2 0 0 1 2-2h9" />
	{:else if name === 'share'}
		<circle cx="18" cy="5" r="2.5" />
		<circle cx="6" cy="12" r="2.5" />
		<circle cx="18" cy="19" r="2.5" />
		<path d="M8.2 10.8l7.6-4.6M8.2 13.2l7.6 4.6" />
	{:else if name === 'arrow-left'}
		<path d="M19 12H5M11 6l-6 6 6 6" />
	{:else if name === 'image'}
		<rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
		<circle cx="9" cy="10" r="1.7" />
		<path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5" />
	{:else if name === 'scissors'}
		<circle cx="6" cy="6.5" r="2.5" />
		<circle cx="6" cy="17.5" r="2.5" />
		<path d="M8 8l12 9M8 16L20 7" />
	{:else if name === 'undo'}
		<path d="M9 8L4.5 12.5 9 17M5 12.5h9a5 5 0 0 1 0 10" transform="translate(0 -3)" />
	{:else if name === 'brush'}
		<path d="M9.5 12.5L18 4a1.8 1.8 0 0 1 2.5 2.5L12 15" />
		<path d="M9.5 12.5c-3-.4-4.6 1.4-4.8 3.6-.1 1.7-.8 2.7-2.2 3.4 3.8 1.5 9.3.6 9.5-4.5z" />
	{:else if name === 'home'}
		<path d="M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6" />
	{:else if name === 'roller'}
		<rect x="3" y="3.5" width="14" height="6" rx="1.8" />
		<path d="M17 6.5h3.5v5.5H11v3" />
		<path d="M9.5 15h3v5.5h-3z" />
	{:else if name === 'turn'}
		<path d="M4 9h14M14 5l4 4-4 4M20 16H7M10.5 12.5L7 16l3.5 3.5" />
	{:else if name === 'chair'}
		<path d="M7 11V7.5A3.5 3.5 0 0 1 10.5 4h3A3.5 3.5 0 0 1 17 7.500V11" />
		<path d="M7 14v-1.500a2 2 0 1 0-3 1.700V18h16v-3.800a2 2 0 1 0-3-1.700V14z" />
		<path d="M6.5 18v2M17.5 18v2" />
	{:else if name === 'basket'}
		<path d="M3.5 10h17l-1.8 9.500H5.300z" />
		<path d="M7.5 10a4.5 5.5 0 0 1 9 0M9 13.500v2.500M12 13.500v2.500M15 13.500v2.5" />
	{:else if name === 'search'}
		<circle cx="10.5" cy="10.5" r="6" />
		<path d="M15 15l5.5 5.5M8 10.5h5M10.5 8v5" />
	{:else if name === 'zoom-out'}
		<circle cx="10.5" cy="10.5" r="6" />
		<path d="M15 15l5.5 5.5M8 10.5h5" />
	{:else if name === 'sound'}
		<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
		<path d="M15.5 9.5a3.6 3.6 0 0 1 0 5M18.3 6.8a7.4 7.4 0 0 1 0 10.4" />
	{:else if name === 'sound-off'}
		<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
		<path d="M16 9.8l4.5 4.4M20.5 9.8L16 14.2" />
	{:else if name === 'rotate-left'}
		<path d="M5 5v5h5" />
		<path d="M5.5 10a7.5 7.5 0 1 1-1 4.5" />
	{:else if name === 'rotate-right'}
		<path d="M19 5v5h-5" />
		<path d="M18.5 10a7.5 7.5 0 1 0 1 4.5" />
	{:else if name === 'scan'}
		<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4" />
		<path d="M12 7.5l4 2.3v4.4l-4 2.3-4-2.3V9.8zM8 9.8l4 2.3 4-2.3M12 12.1v4.4" />
	{:else if name === 'file'}
		<path d="M6 3.5h8l4.5 4.5v12.5H6zM14 3.5V8h4.5" />
		<path d="M12 17.5V12M9.5 14.3L12 11.8l2.5 2.5" />
	{:else if name === 'pencil'}
		<path d="M4.5 19.5l1-4.5L16 4.5l3.5 3.5L9 18.5zM13.5 7l3.5 3.5" />
	{:else if name === 'chevron-up'}
		<path d="M5 15l7-7 7 7" />
	{:else if name === 'chevron-down'}
		<path d="M5 9l7 7 7-7" />
	{:else if name === 'tip-forward'}
		<path d="M4 20.5h16M9 4.5a7.5 5 0 0 1 9 5v5.5" />
		<path d="M14.8 12l3.2 3.2 3.2-3.2" />
		<rect x="4.5" y="9" width="7" height="8" rx="1.5" />
	{:else if name === 'tip-side'}
		<path d="M5 10a7 7 0 0 1 13.5-1M18.8 4.5V9.2h-4.7" />
		<rect x="4" y="13" width="7" height="7.5" rx="1.5" />
		<path d="M14 20.5h6.5" />
	{/if}
</svg>
