/** The roller swings round to its path over about this many cm, so a trembling hand doesn't fan it about. */
const SWING_CM = 3;

/**
 * How far a roller lying at `angle` (0 is level) turns when it is moved by dx, dy over `cm` of wall.
 * It settles across its path; rolling back the way it came needs no turn.
 */
export function swing(angle: number, dx: number, dy: number, cm: number): number {
	const off = Math.atan2(dy, dx) - Math.PI / 2 - angle;
	return (off - Math.PI * Math.round(off / Math.PI)) * (1 - Math.exp(-cm / SWING_CM));
}
