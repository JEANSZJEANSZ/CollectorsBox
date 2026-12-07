import { expect, test } from 'vitest';
import { fitWithin } from './encode';

test('fitWithin caps the long edge and keeps the aspect ratio', () => {
	expect(fitWithin(4000, 3000, 1024)).toEqual({ width: 1024, height: 768 });
	expect(fitWithin(3000, 4000, 1024)).toEqual({ width: 768, height: 1024 });
});

test('fitWithin leaves small images alone', () => {
	expect(fitWithin(500, 300, 1024)).toEqual({ width: 500, height: 300 });
});
