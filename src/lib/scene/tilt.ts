const RAD = Math.PI / 180;
export const MAX_YAW = 6 * RAD;
export const MAX_PITCH = 3 * RAD;

const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));
/** Shortest way round for an angle that repeats every `period` degrees. */
const wrap = (d: number, period: number) => d - period * Math.round(d / period);

/** Turns phone tilt into small camera angles, relative to how the phone was held at the first reading. */
export function createTilt() {
	let level: { beta: number; gamma: number } | null = null;
	return {
		read(beta: number, gamma: number): { yaw: number; pitch: number } {
			level ??= { beta, gamma };
			return {
				yaw: clamp(wrap(gamma - level.gamma, 180) * 0.004, MAX_YAW),
				pitch: clamp(wrap(beta - level.beta, 360) * 0.003, MAX_PITCH)
			};
		},
		reset() {
			level = null;
		}
	};
}

const ASKED = 'cb-tilt-asked';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * iOS only shares tilt after a question that must come from a tap. Asked at most once per device;
 * true when the answer was yes. Call it directly inside the tap handler, before any await.
 */
export async function askForTilt(api: unknown, store: Store): Promise<boolean> {
	const request = (api as { requestPermission?: () => Promise<string> } | undefined)?.requestPermission;
	if (typeof request !== 'function') return false;
	try {
		if (store.getItem(ASKED)) return false;
		store.setItem(ASKED, '1');
	} catch {
		return false; // can't remember the answer, so don't risk asking on every visit
	}
	try {
		return (await request.call(api)) === 'granted';
	} catch {
		store.removeItem(ASKED); // the question was never shown
		return false;
	}
}
