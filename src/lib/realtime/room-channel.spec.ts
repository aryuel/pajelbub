import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { createPrivateRoomChannel, roomTopic } from '#lib/realtime/room-channel.ts';

describe('roomTopic', () => {
	it('normalizes valid room codes into room:<CODE> topics', () => {
		expect(roomTopic(' abc234 ')).toBe('room:ABC234');
	});

	it('rejects malformed or ambiguous room codes', () => {
		expect(() => roomTopic('AB01OI')).toThrow();
		expect(() => roomTopic('SHORT')).toThrow();
	});
});

describe('createPrivateRoomChannel', () => {
	it('sets realtime auth and configures a private channel with self-echo disabled', async () => {
		const fakeChannel = {} as RealtimeChannel;
		const setAuth = vi.fn(() => Promise.resolve());
		const channel = vi.fn(() => fakeChannel);
		const client = {
			realtime: { setAuth },
			channel
		} as unknown as Pick<SupabaseClient, 'channel' | 'realtime'>;

		const result = await createPrivateRoomChannel(client, 'abc234', 'user-1');

		expect(setAuth).toHaveBeenCalledTimes(1);
		expect(channel).toHaveBeenCalledWith('room:ABC234', {
			config: {
				private: true,
				broadcast: { self: false },
				presence: { key: 'user-1', enabled: true }
			}
		});
		expect(result).toBe(fakeChannel);
	});
});
