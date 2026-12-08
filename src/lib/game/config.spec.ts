import { describe, expect, it } from 'vitest';
import {
	BOARD,
	CHAT_COOLDOWN_MS,
	DEFAULT_DIFFICULTY,
	DETACH_HOLD_MS,
	DIFFICULTIES,
	EMOJI_COOLDOWN_MS,
	MOVE_THROTTLE_MS,
	PILE,
	SNAP_TOLERANCE,
	TAB_VARIANTS,
	WORLD
} from '#lib/game/config.ts';

describe('game config', () => {
	it('places board and pile inside the virtual world without overlapping', () => {
		expect(BOARD.x).toBeGreaterThanOrEqual(0);
		expect(BOARD.y).toBeGreaterThanOrEqual(0);
		expect(BOARD.x + BOARD.width).toBeLessThanOrEqual(WORLD.width);
		expect(BOARD.y + BOARD.height).toBeLessThanOrEqual(PILE.y);
		expect(PILE.x + PILE.width).toBeLessThanOrEqual(WORLD.width);
		expect(PILE.y + PILE.height).toBeLessThanOrEqual(WORLD.height);
	});

	it('keeps a 3:2 aspect ratio across the board and all difficulty grids', () => {
		expect(BOARD.width / BOARD.height).toBeCloseTo(1.5);
		for (const level of Object.values(DIFFICULTIES)) {
			expect(level.cols / level.rows).toBeCloseTo(1.5);
		}
		expect(DIFFICULTIES[DEFAULT_DIFFICULTY].cols * DIFFICULTIES[DEFAULT_DIFFICULTY].rows).toBe(24);
		expect(DIFFICULTIES.medium.cols * DIFFICULTIES.medium.rows).toBe(54);
		expect(DIFFICULTIES.hard.cols * DIFFICULTIES.hard.rows).toBe(96);
	});

	it('sets matching, gesture, and rate-limit bounds within documented ranges', () => {
		expect(TAB_VARIANTS).toBe(12);
		expect(SNAP_TOLERANCE).toBeGreaterThanOrEqual(0.15);
		expect(SNAP_TOLERANCE).toBeLessThanOrEqual(0.2);
		expect(DETACH_HOLD_MS).toBe(450);
		expect(MOVE_THROTTLE_MS).toBeGreaterThanOrEqual(50);
		expect(EMOJI_COOLDOWN_MS).toBe(300);
		expect(CHAT_COOLDOWN_MS).toBe(1000);
	});
});
