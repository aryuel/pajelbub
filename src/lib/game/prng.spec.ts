import { describe, expect, it } from 'vitest';
import { createPrng } from './prng.ts';

describe('createPrng', () => {
	it('produces identical sequences for the same seed', () => {
		const a = createPrng(123456789);
		const b = createPrng(123456789);

		const seqA = Array.from({ length: 20 }, () => a.next());
		const seqB = Array.from({ length: 20 }, () => b.next());
		expect(seqA).toEqual(seqB);

		const intsA = Array.from({ length: 20 }, () => a.nextInt(0, 12));
		const intsB = Array.from({ length: 20 }, () => b.nextInt(0, 12));
		expect(intsA).toEqual(intsB);
	});

	it('produces distinct sequences for different seeds including 0, 1, and >32-bit values', () => {
		const seeds = [0, 1, 2, -42, 0x1_0000_0001, 0x1_0000_0002];
		const sequences = seeds.map((seed) => {
			const rng = createPrng(seed);
			return Array.from({ length: 8 }, () => rng.next()).join(',');
		});

		expect(new Set(sequences).size).toBe(seeds.length);
	});

	it('keeps next() in [0, 1) and nextInt() strictly within bounds', () => {
		const rng = createPrng(987654);
		const seen = new Set<number>();

		for (let i = 0; i < 500; i += 1) {
			const val = rng.next();
			expect(val).toBeGreaterThanOrEqual(0);
			expect(val).toBeLessThan(1);

			const picked = rng.nextInt(-2, 4);
			expect(Number.isInteger(picked)).toBe(true);
			expect(picked).toBeGreaterThanOrEqual(-2);
			expect(picked).toBeLessThan(4);
			seen.add(picked);
		}

		expect(seen.size).toBe(6);
		expect(() => rng.nextInt(3, 3)).toThrow(RangeError);
		expect(() => rng.nextInt(1.5, 4)).toThrow(RangeError);
		expect(() => createPrng(Number.NaN)).toThrow(RangeError);
	});

	it('shuffles without mutating input and reproduces the same order per seed', () => {
		const original = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
		const shuffledA = createPrng(42).shuffle(original);
		const shuffledB = createPrng(42).shuffle(original);

		expect(original).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
		expect(shuffledA).toEqual(shuffledB);
		expect([...shuffledA].sort()).toEqual([...original].sort());
		expect(shuffledA).not.toEqual(original);
	});
});
