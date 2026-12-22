import { describe, expect, it, vi } from 'vitest';
import { askForTilt, createTilt, MAX_PITCH, MAX_YAW } from './tilt';

function memory(init: Record<string, string> = {}) {
	const m = new Map(Object.entries(init));
	return {
		getItem: (k: string) => m.get(k) ?? null,
		setItem: (k: string, v: string) => void m.set(k, v),
		removeItem: (k: string) => void m.delete(k)
	};
}

describe('createTilt', () => {
	it('the first reading is level, whatever angle the phone is held at', () => {
		const t = createTilt();
		expect(t.read(72, -14)).toEqual({ yaw: 0, pitch: 0 });
	});
	it('follows the change from there and stays within bounds', () => {
		const t = createTilt();
		t.read(30, 0);
		const r = t.read(40, 10);
		expect(r.yaw).toBeGreaterThan(0);
		expect(r.pitch).toBeGreaterThan(0);
		expect(t.read(120, 80)).toEqual({ yaw: MAX_YAW, pitch: MAX_PITCH });
		expect(t.read(-60, -80)).toEqual({ yaw: -MAX_YAW, pitch: -MAX_PITCH });
	});
	it('does not swing when an angle wraps around', () => {
		const t = createTilt();
		t.read(179, 89);
		const r = t.read(-179, -89);
		expect(Math.abs(r.yaw)).toBeLessThan(0.01);
		expect(Math.abs(r.pitch)).toBeLessThan(0.01);
	});
	it('reset takes the next reading as level', () => {
		const t = createTilt();
		t.read(10, 0);
		t.reset();
		expect(t.read(60, 20)).toEqual({ yaw: 0, pitch: 0 });
	});
});

describe('askForTilt', () => {
	it('does nothing where no permission is needed', async () => {
		expect(await askForTilt({}, memory())).toBe(false);
		expect(await askForTilt(undefined, memory())).toBe(false);
	});
	it('asks once and reports a yes', async () => {
		const api = { requestPermission: vi.fn().mockResolvedValue('granted') };
		const store = memory();
		expect(await askForTilt(api, store)).toBe(true);
		expect(await askForTilt(api, store)).toBe(false);
		expect(api.requestPermission).toHaveBeenCalledTimes(1);
	});
	it('remembers a refusal', async () => {
		const api = { requestPermission: vi.fn().mockResolvedValue('denied') };
		const store = memory();
		expect(await askForTilt(api, store)).toBe(false);
		await askForTilt(api, store);
		expect(api.requestPermission).toHaveBeenCalledTimes(1);
	});
	it('may ask on a later tap when the browser never showed the question', async () => {
		const api = { requestPermission: vi.fn().mockRejectedValueOnce(new Error('no gesture')).mockResolvedValue('granted') };
		const store = memory();
		expect(await askForTilt(api, store)).toBe(false);
		expect(await askForTilt(api, store)).toBe(true);
	});
	it('never asks when the answer could not be remembered', async () => {
		const api = { requestPermission: vi.fn().mockResolvedValue('denied') };
		const broken = { ...memory(), setItem: () => { throw new Error('blocked'); } };
		expect(await askForTilt(api, broken)).toBe(false);
		expect(api.requestPermission).not.toHaveBeenCalled();
	});
});
