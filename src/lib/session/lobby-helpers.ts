import * as v from 'valibot';
import { DISPLAY_NAME_MAX_LENGTH, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '#lib/game/config.ts';
import { PresencePayloadSchema, type PresenceState } from '#lib/realtime/room-channel.ts';

const ALLOWED_CHARS = new Set(ROOM_CODE_ALPHABET);
const AMBIGUOUS_CODE_CHARS = new Set(['0', 'O', '1', 'I']);
const ROOM_PATH_REGEX = /\/room\/([A-Za-z0-9_-]+)/i;

export const DISPLAY_NAME_STORAGE_KEY = 'pajelbub:display_name';

export function sanitizeRoomCodeInput(raw: string): string {
	let result = '';
	for (const ch of raw.toUpperCase()) {
		if (ALLOWED_CHARS.has(ch)) {
			result += ch;
			if (result.length >= ROOM_CODE_LENGTH) {
				break;
			}
		}
	}
	return result;
}

export function hasAmbiguousRoomCodeChars(raw: string): boolean {
	for (const ch of raw.toUpperCase()) {
		if (AMBIGUOUS_CODE_CHARS.has(ch)) {
			return true;
		}
	}
	return false;
}

export function extractRoomCodeFromPaste(raw: string): string {
	const trimmed = raw.trim();
	const pathMatch = ROOM_PATH_REGEX.exec(trimmed);
	const candidate = pathMatch ? pathMatch[1] : trimmed;
	return sanitizeRoomCodeInput(candidate);
}

export function splitCodeToSlots(code: string): string[] {
	const clean = sanitizeRoomCodeInput(code);
	return Array.from({ length: ROOM_CODE_LENGTH }, (_, index) => clean[index] ?? '');
}

export function normalizeDisplayName(raw: string): string {
	return raw.trim().slice(0, DISPLAY_NAME_MAX_LENGTH);
}

export function nowIso(): string {
	return new Date().toISOString();
}

export function parsePresenceRecords(rawState: Record<string, unknown[]>): PresenceState[] {
	const byUser = new Map<string, PresenceState>();
	for (const entries of Object.values(rawState)) {
		if (!Array.isArray(entries)) {
			continue;
		}
		for (const entry of entries) {
			const parsed = v.safeParse(PresencePayloadSchema, entry);
			if (parsed.success) {
				byUser.set(parsed.output.userId, parsed.output);
			}
		}
	}
	return [...byUser.values()];
}
