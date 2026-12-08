import * as v from 'valibot';
import { REALTIME_SUBSCRIBE_STATES, type RealtimeChannel } from '@supabase/supabase-js';
import { createPrivateRoomChannel, type PresenceState } from '#lib/realtime/room-channel.ts';
import { supabase } from '#lib/supabase.ts';
import { nowIso, parsePresenceRecords } from './lobby-helpers.ts';
import { mapRoomError, RoomCodeSchema } from './room-rpc.ts';

export type RoomStatus = 'loading' | 'needs-join' | 'ready' | 'error';
export type ChannelStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting';

export type RoomInfo = {
	id: string;
	code: string;
	hostId: string;
	difficulty: string;
};

export type RoomMember = {
	userId: string;
	displayName: string;
	color: string;
	joinedAt: string;
};

const RoomRowSchema = v.object({
	id: v.string(),
	code: v.string(),
	host_id: v.string(),
	difficulty: v.string(),
	expires_at: v.string()
});

const MemberRowSchema = v.object({
	user_id: v.string(),
	display_name: v.string(),
	color: v.string(),
	joined_at: v.string()
});

function toRoomMember(row: v.InferOutput<typeof MemberRowSchema>): RoomMember {
	return {
		userId: row.user_id,
		displayName: row.display_name,
		color: row.color,
		joinedAt: row.joined_at
	};
}

export function createRoomLobbyStore() {
	let status = $state<RoomStatus>('loading');
	let channelStatus = $state<ChannelStatus>('idle');
	let room = $state<RoomInfo | null>(null);
	let members = $state<RoomMember[]>([]);
	let onlineEntries = $state<PresenceState[]>([]);
	let errorMessage = $state<string | null>(null);

	let activeChannel: RealtimeChannel | null = null;
	let generation = 0;
	let membersRefreshPromise: Promise<void> | null = null;

	const onlineUserIds = $derived(onlineEntries.map((entry) => entry.userId));

	function cleanupChannel() {
		if (activeChannel) {
			const channelToRemove = activeChannel;
			activeChannel = null;
			void supabase.removeChannel(channelToRemove);
		}
		channelStatus = 'idle';
		onlineEntries = [];
	}

	async function fetchMembers(roomId: string, runGeneration: number) {
		if (membersRefreshPromise) {
			return membersRefreshPromise;
		}
		membersRefreshPromise = (async () => {
			const { data, error } = await supabase
				.from('room_members')
				.select('user_id, display_name, color, joined_at')
				.eq('room_id', roomId)
				.order('joined_at', { ascending: true });

			if (runGeneration !== generation || error) {
				if (error) {
					console.error('Failed to load room members:', error);
				}
				return;
			}

			const parsed = v.safeParse(v.array(MemberRowSchema), data ?? []);
			if (parsed.success) {
				members = parsed.output.map(toRoomMember);
			}
		})().finally(() => {
			membersRefreshPromise = null;
		});

		return membersRefreshPromise;
	}

	async function openChannel(roomInfo: RoomInfo, me: RoomMember, runGeneration: number) {
		channelStatus = 'connecting';
		try {
			const channel = await createPrivateRoomChannel(supabase, roomInfo.code, me.userId);
			if (runGeneration !== generation) {
				void supabase.removeChannel(channel);
				return;
			}

			activeChannel = channel;

			channel.on('presence', { event: 'sync' }, () => {
				if (runGeneration !== generation) {
					return;
				}
				const records = parsePresenceRecords(channel.presenceState());
				onlineEntries = records;

				const hasUnknownMember = records.some(
					(entry) => !members.some((member) => member.userId === entry.userId)
				);
				if (hasUnknownMember) {
					void fetchMembers(roomInfo.id, runGeneration);
				}
			});

			channel.subscribe((subStatus) => {
				if (runGeneration !== generation) {
					return;
				}
				if (subStatus === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED) {
					channelStatus = 'connected';
					void channel.track({
						userId: me.userId,
						name: me.displayName,
						color: me.color,
						onlineAt: nowIso()
					});
					return;
				}
				if (
					subStatus === REALTIME_SUBSCRIBE_STATES.CHANNEL_ERROR ||
					subStatus === REALTIME_SUBSCRIBE_STATES.TIMED_OUT ||
					subStatus === REALTIME_SUBSCRIBE_STATES.CLOSED
				) {
					channelStatus = 'reconnecting';
				}
			});
		} catch (err) {
			if (runGeneration !== generation) {
				return;
			}
			console.error('Failed to open private room channel:', err);
			channelStatus = 'reconnecting';
		}
	}

	async function load(rawCode: string, userId: string): Promise<void> {
		generation += 1;
		const runGeneration = generation;
		cleanupChannel();

		status = 'loading';
		errorMessage = null;
		room = null;
		members = [];

		const parsedCode = v.safeParse(RoomCodeSchema, rawCode);
		if (!parsedCode.success) {
			status = 'error';
			errorMessage = mapRoomError('room_not_found');
			return;
		}

		try {
			const { data: roomData, error: roomError } = await supabase
				.from('rooms')
				.select('id, code, host_id, difficulty, expires_at')
				.eq('code', parsedCode.output)
				.maybeSingle();

			if (runGeneration !== generation) {
				return;
			}

			if (roomError) {
				console.error('Failed to load room:', roomError);
				status = 'error';
				errorMessage = mapRoomError('unknown');
				return;
			}

			if (!roomData) {
				status = 'needs-join';
				return;
			}

			const parsedRoom = v.safeParse(RoomRowSchema, roomData);
			if (!parsedRoom.success) {
				status = 'error';
				errorMessage = mapRoomError('unknown');
				return;
			}

			if (Date.parse(parsedRoom.output.expires_at) <= Date.now()) {
				status = 'error';
				errorMessage = mapRoomError('room_not_found');
				return;
			}

			const nextRoom: RoomInfo = {
				id: parsedRoom.output.id,
				code: parsedRoom.output.code,
				hostId: parsedRoom.output.host_id,
				difficulty: parsedRoom.output.difficulty
			};

			await fetchMembers(nextRoom.id, runGeneration);
			if (runGeneration !== generation) {
				return;
			}

			const me = members.find((member) => member.userId === userId);
			if (!me) {
				status = 'needs-join';
				return;
			}

			room = nextRoom;
			status = 'ready';
			await openChannel(nextRoom, me, runGeneration);
		} catch (err) {
			if (runGeneration !== generation) {
				return;
			}
			console.error('Unexpected room load failure:', err);
			status = 'error';
			errorMessage = mapRoomError('unknown');
		}
	}

	function disconnect() {
		generation += 1;
		cleanupChannel();
	}

	return {
		get status() {
			return status;
		},
		get channelStatus() {
			return channelStatus;
		},
		get room() {
			return room;
		},
		get members() {
			return members;
		},
		get onlineEntries() {
			return onlineEntries;
		},
		get onlineUserIds() {
			return onlineUserIds;
		},
		get errorMessage() {
			return errorMessage;
		},
		load,
		disconnect
	};
}
