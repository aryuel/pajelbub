import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import * as v from 'valibot';
import { DISPLAY_NAME_MAX_LENGTH, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '#lib/game/config.ts';

const ROOM_CODE_REGEX = new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`);
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export const PresencePayloadSchema = v.object({
	userId: v.pipe(v.string(), v.uuid()),
	name: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(DISPLAY_NAME_MAX_LENGTH)),
	color: v.pipe(v.string(), v.regex(HEX_COLOR_REGEX)),
	onlineAt: v.pipe(v.string(), v.minLength(1))
});

export type PresenceState = v.InferOutput<typeof PresencePayloadSchema>;

export function roomTopic(rawCode: string): string {
	const code = rawCode.trim().toUpperCase();
	if (!ROOM_CODE_REGEX.test(code)) {
		throw new Error(`Invalid room code for topic: ${rawCode}`);
	}
	return `room:${code}`;
}

export async function createPrivateRoomChannel(
	client: Pick<SupabaseClient, 'channel' | 'realtime'>,
	roomCode: string,
	userId: string
): Promise<RealtimeChannel> {
	await client.realtime.setAuth();
	return client.channel(roomTopic(roomCode), {
		config: {
			private: true,
			broadcast: { self: false },
			presence: { key: userId, enabled: true }
		}
	});
}
