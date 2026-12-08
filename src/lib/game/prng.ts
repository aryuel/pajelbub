export type Prng = {
	next: () => number;
	nextInt: (minInclusive: number, maxExclusive: number) => number;
	shuffle: <T>(items: readonly T[]) => T[];
};

function mixSeed(seed: number): number {
	if (!Number.isFinite(seed)) {
		throw new RangeError(`Seed must be a finite number, received ${String(seed)}`);
	}
	const low = seed >>> 0;
	const high = Math.floor(seed / 0x100000000) >>> 0;
	let h = (low ^ Math.imul(high ^ 0x9e3779b9, 0x85ebca6b)) >>> 0;
	h ^= h >>> 16;
	h = Math.imul(h, 0x85ebca6b) >>> 0;
	h ^= h >>> 13;
	h = Math.imul(h, 0xc2b2ae35) >>> 0;
	h ^= h >>> 16;
	return h >>> 0;
}

export function createPrng(seed: number): Prng {
	let state = mixSeed(seed);

	function next(): number {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
	}

	function nextInt(minInclusive: number, maxExclusive: number): number {
		if (!Number.isInteger(minInclusive) || !Number.isInteger(maxExclusive)) {
			throw new RangeError('nextInt bounds must be integers');
		}
		if (maxExclusive <= minInclusive) {
			throw new RangeError(
				`maxExclusive (${maxExclusive}) must be greater than minInclusive (${minInclusive})`
			);
		}
		const span = maxExclusive - minInclusive;
		return minInclusive + Math.floor(next() * span);
	}

	function shuffle<T>(items: readonly T[]): T[] {
		const copy = [...items];
		for (let i = copy.length - 1; i > 0; i -= 1) {
			const j = nextInt(0, i + 1);
			const tmp = copy[i];
			copy[i] = copy[j];
			copy[j] = tmp;
		}
		return copy;
	}

	return { next, nextInt, shuffle };
}
