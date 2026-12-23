import type { Weather } from './light';

/** A small drawing of each kind of weather for its swatch, on its own bit of sky. */
const cloud = (y: number, fill: string) => `<path fill='${fill}' d='M12 ${y + 9}a5 5 0 0 1 .5-10 8 8 0 0 1 15.3-1.5 6 6 0 0 1 1.7 11.5z'/>`;
const line = (d: string, stroke: string, width = 1.8) => `<path d='${d}' fill='none' stroke='${stroke}' stroke-width='${width}' stroke-linecap='round'/>`;
const dots = (at: [number, number, number][], fill: string) => at.map(([x, y, r]) => `<circle cx='${x}' cy='${y}' r='${r}' fill='${fill}'/>`).join('');
const blade = (d: string, at: [x: number, y: number, turn: number, fill: string][]) => at.map(([x, y, turn, fill]) => `<path d='${d}' transform='translate(${x} ${y}) rotate(${turn})' fill='${fill}'/>`).join('');

const DRAWINGS: Record<Weather, [sky: string, drawing: string]> = {
	clear: ['#8cc5ec', `<circle cx='20' cy='20' r='6.5' fill='#ffd870'/>${line('M20 8.5V6M20 34v-2.5M8.5 20H6M34 20h-2.5M11.9 11.9l-1.7-1.7M29.8 29.8l-1.7-1.7M28.1 11.9l1.7-1.7M10.2 29.8l1.7-1.7', '#ffd870', 2.2)}`],
	cloudy: ['#9db3c2', cloud(14, '#d5dde0') + `<g transform='translate(3 8)'>${cloud(14, '#f4f3ec')}</g>`],
	rain: ['#6d8295', cloud(11, '#dbe2e5') + line('M13 25l-1.5 5M20 25l-1.5 5M27 25l-1.5 5', '#cfe6f5', 2)],
	storm: ['#46536a', cloud(11, '#a9b4c4') + line('M21 22l-4 6h5l-4 6', '#ffdf85', 2.2) + line('M12 25l-1.5 5M29 25l-1.5 5', '#bcd3e6')],
	snow: ['#7f9abb', cloud(10, '#eef2f5') + dots([[12, 26, 1.8], [20, 25, 1.8], [28, 27, 1.8], [16, 32, 1.8], [24, 33, 1.8]], '#ffffff')],
	fog: ['#b9c4c3', line('M9 14h17M14 20h18M8 26h15M27 26h4M13 32h15', '#f6f4ec', 2.6)],
	petals: ['#a9d2ec', blade('M0-5.5C4-3 3.5 3 0 5.5 -3.5 3-4-3 0-5.5z', [[13, 12, 35, '#ee8fae'], [27, 15, -50, '#f7b6c8'], [18, 24, 80, '#f7b6c8'], [30, 29, 20, '#ee8fae'], [11, 32, -30, '#e77a9d']])],
	leaves: ['#a8c4d2', blade('M0-7C5-3 4.5 3 0 6V9 6C-4.5 3-5-3 0-7z', [[14, 13, 40, '#d9762b'], [28, 17, -35, '#b8402a'], [13, 29, -70, '#e2a03a'], [27, 31, 25, '#d9762b']])],
	fireflies: ['#2b3560', `<g opacity='.35'>${dots([[13, 14, 5], [27, 20, 6], [15, 29, 5]], '#dcf07a')}</g>${dots([[13, 14, 2], [27, 20, 2.4], [15, 29, 2], [30, 9, 1], [22, 33, 1]], '#f2ffab')}`]
};

/** CSS backgrounds. */
export const WEATHER_LOOK = Object.fromEntries(
	Object.entries(DRAWINGS).map(([id, [sky, drawing]]) => {
		const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'>${drawing}</svg>`;
		return [id, `url("data:image/svg+xml,${encodeURIComponent(svg)}") center / 100% no-repeat, ${sky}`];
	})
) as Record<Weather, string>;
