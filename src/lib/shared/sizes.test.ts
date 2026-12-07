import { expect, test } from 'vitest';
import { cardDims, DESK_CAP, SIZE_MM } from './sizes';

test('cardDims keeps the long edge at the size and rounds the other', () => {
	expect(cardDims(0.4, 'medium')).toEqual({ widthMm: 56, heightMm: 140 });
	expect(cardDims(2, 'small')).toEqual({ widthMm: 80, heightMm: 40 });
});

test('cardDims never goes below 10 mm', () => {
	expect(cardDims(50, 'small').heightMm).toBe(10);
});

test('constants match the spec', () => {
	expect(SIZE_MM).toEqual({ small: 80, medium: 140, large: 220 });
	expect(DESK_CAP).toBe(60);
});
