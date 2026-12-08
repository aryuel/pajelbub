import {
	createClient,
	REALTIME_SUBSCRIBE_STATES,
	type RealtimeChannel
} from '@supabase/supabase-js';
import { loadEnv } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPrivateRoomChannel, roomTopic } from '#lib/realtime/room-channel.ts';
import { createRoom, joinRoom } from './room-rpc.ts';

const loadedEnv = loadEnv('', process.cwd(), 'PUBLIC_');
const supabaseUrl = loadedEnv.PUBLIC_SUPABASE_URL || process.env.PUBLIC_SUPABASE_URL || '';
const supabasePublishableKey =
	loadedEnv.PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';

function createEphemeralClient() {
	return createClient(supabaseUrl, supabasePublishableKey, {
		auth: {
			persistSession: false,
			autoRefreshToken: false
		}
	});
}

type EphemeralClient = ReturnType<typeof createEphemeralClient>;

type EphemeralSession = {
	client: EphemeralClient;
	userId: string;
};

type SubscribeResult = {
	status: REALTIME_SUBSCRIBE_STATES | 'TIMEOUT';
	message: string | null;
};

async function signInAnonymousClient(): Promise<EphemeralSession> {
	const client = createEphemeralClient();
	const { data, error } = await client.auth.signInAnonymously();
	if (error || !data.user) {
		throw new Error(`Anonymous sign-in failed in integration test: ${error?.message ?? 'no user'}`);
	}
	return { client, userId: data.user.id };
}

function subscribeAndWait(channel: RealtimeChannel, timeoutMs = 10000): Promise<SubscribeResult> {
	return new Promise((resolve) => {
		const timer = setTimeout(() => {
			resolve({ status: 'TIMEOUT', message: null });
		}, timeoutMs);

		channel.subscribe((status, err) => {
			if (
				status === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED ||
				status === REALTIME_SUBSCRIBE_STATES.CHANNEL_ERROR ||
				status === REALTIME_SUBSCRIBE_STATES.TIMED_OUT ||
				status === REALTIME_SUBSCRIBE_STATES.CLOSED
			) {
				clearTimeout(timer);
				resolve({
					status,
					message: err?.message ?? null
				});
			}
		});
	});
}

describe('Gate 1 security integration against Supabase', () => {
	let anonClient: EphemeralClient;
	let host: EphemeralSession;
	let partner: EphemeralSession;
	let outsider: EphemeralSession;
	let roomId: string;
	let roomCode: string;

	beforeAll(async () => {
		expect(supabaseUrl).toMatch(/^https?:\/\//);
		expect(supabasePublishableKey.length).toBeGreaterThan(10);

		anonClient = createEphemeralClient();
		[host, partner, outsider] = await Promise.all([
			signInAnonymousClient(),
			signInAnonymousClient(),
			signInAnonymousClient()
		]);

		const created = await createRoom('HostTest', host.client);
		if (!created.ok) {
			throw new Error(`Failed to create test room: ${created.code} (${created.message})`);
		}
		roomId = created.roomId;
		roomCode = created.code;

		const joined = await joinRoom(roomCode, 'PartnerTest', partner.client);
		if (!joined.ok) {
			throw new Error(`Partner failed to join room: ${joined.code} (${joined.message})`);
		}
	}, 25000);

	afterAll(async () => {
		await Promise.allSettled([
			anonClient?.removeAllChannels(),
			host?.client.removeAllChannels(),
			partner?.client.removeAllChannels(),
			outsider?.client.removeAllChannels()
		]);
	}, 15000);

	it('rejects unauthenticated anon reads and RPC calls', async () => {
		const roomsQuery = await anonClient.from('rooms').select('id').eq('id', roomId);
		expect(roomsQuery.error).not.toBeNull();
		expect(roomsQuery.data).toBeNull();

		const createRpc = await createRoom('AnonUser', anonClient);
		expect(createRpc.ok).toBe(false);

		const joinRpc = await joinRoom(roomCode, 'AnonUser', anonClient);
		expect(joinRpc.ok).toBe(false);
	});

	it('rejects a 3rd member via join_room, keeps 2nd member rejoin idempotent, and maps missing codes', async () => {
		const thirdJoin = await joinRoom(roomCode, 'Intruder', outsider.client);
		expect(thirdJoin).toEqual({
			ok: false,
			code: 'room_full',
			message: 'Room ini sudah penuh berdua.'
		});

		const partnerRejoin = await joinRoom(roomCode, 'PartnerTest', partner.client);
		expect(partnerRejoin).toEqual({ ok: true, roomId });

		const wrongCode = await joinRoom('AAAAAA', 'Intruder', outsider.client);
		expect(wrongCode).toEqual({
			ok: false,
			code: 'room_not_found',
			message: 'Kode room tidak ketemu. Coba cek lagi ya.'
		});
	});

	it('prevents non-members from reading rooms, room_members, or rounds and blocks direct client writes', async () => {
		const [outsiderRoom, outsiderMembers, outsiderRounds] = await Promise.all([
			outsider.client.from('rooms').select('*').eq('id', roomId),
			outsider.client.from('room_members').select('*').eq('room_id', roomId),
			outsider.client.from('rounds').select('*').eq('room_id', roomId)
		]);

		expect(outsiderRoom.error).toBeNull();
		expect(outsiderRoom.data).toEqual([]);
		expect(outsiderMembers.error).toBeNull();
		expect(outsiderMembers.data).toEqual([]);
		expect(outsiderRounds.error).toBeNull();
		expect(outsiderRounds.data).toEqual([]);

		const [hostRoom, partnerMembers] = await Promise.all([
			host.client.from('rooms').select('id, code').eq('id', roomId),
			partner.client.from('room_members').select('user_id').eq('room_id', roomId)
		]);
		expect(hostRoom.error).toBeNull();
		expect(hostRoom.data).toHaveLength(1);
		expect(partnerMembers.error).toBeNull();
		expect(partnerMembers.data).toHaveLength(2);

		const directInsertMember = await outsider.client.from('room_members').insert({
			room_id: roomId,
			user_id: outsider.userId,
			display_name: 'Bypass',
			color: '#CC3167'
		});
		expect(directInsertMember.error).not.toBeNull();

		const directUpdateRoom = await host.client
			.from('rooms')
			.update({ status: 'finished' })
			.eq('id', roomId);
		expect(directUpdateRoom.error).not.toBeNull();

		const directAttemptsRead = await outsider.client.from('join_attempts').select('*');
		expect(directAttemptsRead.error).not.toBeNull();
	});

	it('allows room members on private channel while blocking non-member subscribe and broadcast send', async () => {
		const receivedByPartner: unknown[] = [];
		const topic = roomTopic(roomCode);

		const hostChannel = await createPrivateRoomChannel(host.client, roomCode, host.userId);
		const partnerChannel = await createPrivateRoomChannel(partner.client, roomCode, partner.userId);
		partnerChannel.on('broadcast', { event: 'ping' }, ({ payload }) => {
			receivedByPartner.push(payload);
		});

		const [hostSub, partnerSub] = await Promise.all([
			subscribeAndWait(hostChannel),
			subscribeAndWait(partnerChannel)
		]);
		expect(hostSub.status).toBe(REALTIME_SUBSCRIBE_STATES.SUBSCRIBED);
		expect(partnerSub.status).toBe(REALTIME_SUBSCRIBE_STATES.SUBSCRIBED);

		const outsiderPrivateChannel = await createPrivateRoomChannel(
			outsider.client,
			roomCode,
			outsider.userId
		);
		const outsiderPrivateSub = await subscribeAndWait(outsiderPrivateChannel);
		expect(outsiderPrivateSub.status).toBe(REALTIME_SUBSCRIBE_STATES.CHANNEL_ERROR);
		expect(outsiderPrivateSub.message ?? '').toContain('Unauthorized');

		await expect(outsiderPrivateChannel.httpSend('ping', { spoofed: true })).rejects.toThrow(
			/Unauthorized/i
		);
		await outsider.client.removeChannel(outsiderPrivateChannel);

		await outsider.client.realtime.setAuth();
		const outsiderPublicChannel = outsider.client.channel(topic, {
			config: { private: false }
		});
		const outsiderPublicSub = await subscribeAndWait(outsiderPublicChannel);
		expect(outsiderPublicSub.status).toBe(REALTIME_SUBSCRIBE_STATES.CHANNEL_ERROR);
		expect(outsiderPublicSub.message ?? '').toContain('PrivateOnly');
		await outsider.client.removeChannel(outsiderPublicChannel);

		const sendStatus = await hostChannel.send({
			type: 'broadcast',
			event: 'ping',
			payload: { from: 'host' }
		});
		expect(sendStatus).toBe('ok');

		await new Promise((resolve) => setTimeout(resolve, 1200));
		expect(receivedByPartner).toEqual([{ from: 'host' }]);
	}, 25000);

	it('enforces join_room rate limit after 10 attempts within one minute', async () => {
		// Earlier tests already performed 2 joinRoom calls as outsider (room_full + AAAAAA).
		let lastErrorCode: string | null = null;
		for (let attempt = 3; attempt <= 12; attempt += 1) {
			const result = await joinRoom('AAAAAA', 'Intruder', outsider.client);
			if (!result.ok) {
				lastErrorCode = result.code;
				if (lastErrorCode === 'too_many_attempts') {
					break;
				}
			}
		}

		expect(lastErrorCode).toBe('too_many_attempts');
	}, 20000);
});
