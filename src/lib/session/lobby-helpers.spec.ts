import { describe, expect, it } from 'vitest';
import {
	extractRoomCodeFromPaste,
	hasAmbiguousRoomCodeChars,
	normalizeDisplayName,
	parsePresenceRecords,
	sanitizeRoomCodeInput,
	splitCodeToSlots
} from './lobby-helpers.ts';

describe('lobby-helpers', () => {
	it('sanitizes room codes to uppercase allowed alphabet without 0/O/1/I', () => {
		expect(sanitizeRoomCodeInput('k7p-0o1i-3mx!')).toBe('K7P3MX');
		expect(sanitizeRoomCodeInput('abcdefghjk')).toBe('ABCDEF');
	});

	it('flags ambiguous 0/O/1/I characters for user feedback', () => {
		expect(hasAmbiguousRoomCodeChars('0')).toBe(true);
		expect(hasAmbiguousRoomCodeChars('o')).toBe(true);
		expect(hasAmbiguousRoomCodeChars('1')).toBe(true);
		expect(hasAmbiguousRoomCodeChars('i')).toBe(true);
		expect(hasAmbiguousRoomCodeChars('k7p3mx')).toBe(false);
	});

	it('extracts room codes from pasted URLs or raw strings', () => {
		expect(extractRoomCodeFromPaste('http://localhost:5173/room/k7p3mx')).toBe('K7P3MX');
		expect(extractRoomCodeFromPaste('  ab-c2 3d  ')).toBe('ABC23D');
	});

	it('splits sanitized code into fixed 6-character slot array', () => {
		expect(splitCodeToSlots('k7p')).toEqual(['K', '7', 'P', '', '', '']);
		expect(splitCodeToSlots('k7p3mx')).toEqual(['K', '7', 'P', '3', 'M', 'X']);
	});

	it('normalizes display name whitespace cleanly', () => {
		expect(normalizeDisplayName('  Aryuel  ')).toBe('Aryuel');
	});

	it('parses valid presence records and ignores malformed payloads', () => {
		const validId = '11111111-1111-4111-8111-111111111111';
		const parsed = parsePresenceRecords({
			[validId]: [
				{
					userId: validId,
					name: 'Rani',
					color: '#CC3167',
					onlineAt: '2026-12-08T00:00:00.000Z'
				}
			],
			bad: [{ userId: 'not-a-uuid', name: '', color: 'red', onlineAt: '' }]
		});

		expect(parsed).toEqual([
			{
				userId: validId,
				name: 'Rani',
				color: '#CC3167',
				onlineAt: '2026-12-08T00:00:00.000Z'
			}
		]);
	});
});
