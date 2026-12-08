import { describe, expect, it, vi } from 'vitest';
import { PLAYER_COLORS } from '#lib/game/config.ts';
import { createRoom, joinRoom, mapRoomError, type RpcClient } from '#lib/session/room-rpc.ts';

describe('mapRoomError', () => {
	it('maps known RPC error codes to Indonesian messages', () => {
		expect(mapRoomError('room_not_found')).toBe('Kode room tidak ketemu. Coba cek lagi ya.');
		expect(mapRoomError('room_full')).toBe('Room ini sudah penuh berdua.');
		expect(mapRoomError('too_many_attempts')).toBe('Terlalu cepat nih. Tunggu sebentar ya.');
		expect(mapRoomError('too_many_rooms')).toContain('beberapa room aktif');
		expect(mapRoomError('unrecognized_code')).toBe('Ada yang salah. Coba lagi sebentar lagi.');
		expect(mapRoomError(null)).toBe('Ada yang salah. Coba lagi sebentar lagi.');
	});
});

describe('createRoom', () => {
	it('rejects empty or control-character display names before calling RPC', async () => {
		const rpc = vi.fn<RpcClient['rpc']>();
		const emptyResult = await createRoom('   ', { rpc });
		const ctrlResult = await createRoom('Arya\n', { rpc });
		const innerCtrlResult = await createRoom('Ar\nya', { rpc });
		const longResult = await createRoom('a'.repeat(21), { rpc });

		expect(emptyResult).toEqual({
			ok: false,
			code: 'invalid_input',
			message: mapRoomError('invalid_input')
		});
		expect(ctrlResult.ok).toBe(false);
		expect(innerCtrlResult.ok).toBe(false);
		expect(longResult.ok).toBe(false);
		expect(rpc).not.toHaveBeenCalled();
	});

	it('trims display name, sends host color, and returns roomId + code', async () => {
		const rpc = vi.fn<RpcClient['rpc']>(() =>
			Promise.resolve({
				data: [{ room_id: 'room-uuid-1', code: 'ABC234' }],
				error: null
			})
		);

		const result = await createRoom('  Sari  ', { rpc });

		expect(rpc).toHaveBeenCalledWith('create_room', {
			p_display_name: 'Sari',
			p_color: PLAYER_COLORS.host
		});
		expect(result).toEqual({ ok: true, roomId: 'room-uuid-1', code: 'ABC234' });
	});

	it('maps RPC exception messages cleanly', async () => {
		const rpc = vi.fn<RpcClient['rpc']>(() =>
			Promise.resolve({ data: null, error: { message: 'too_many_rooms' } })
		);

		const result = await createRoom('Sari', { rpc });

		expect(result).toEqual({
			ok: false,
			code: 'too_many_rooms',
			message: mapRoomError('too_many_rooms')
		});
	});
});

describe('joinRoom', () => {
	it('rejects malformed codes (ambiguous 0/O/1/I or wrong length) client-side', async () => {
		const rpc = vi.fn<RpcClient['rpc']>();

		const ambiguous = await joinRoom('AB01OI', 'Budi', { rpc });
		const tooShort = await joinRoom('ABC23', 'Budi', { rpc });

		expect(ambiguous).toEqual({
			ok: false,
			code: 'invalid_input',
			message: mapRoomError('invalid_input')
		});
		expect(tooShort.ok).toBe(false);
		expect(rpc).not.toHaveBeenCalled();
	});

	it('normalizes lowercase code and returns roomId on success', async () => {
		const rpc = vi.fn<RpcClient['rpc']>(() =>
			Promise.resolve({
				data: [{ room_id: 'room-uuid-2', error: null }],
				error: null
			})
		);

		const result = await joinRoom(' abc234 ', ' Budi ', { rpc });

		expect(rpc).toHaveBeenCalledWith('join_room', {
			p_code: 'ABC234',
			p_display_name: 'Budi',
			p_color: PLAYER_COLORS.guest
		});
		expect(result).toEqual({ ok: true, roomId: 'room-uuid-2' });
	});

	it('surfaces join_room row-level error codes such as room_full and room_not_found', async () => {
		const rpc = vi
			.fn<RpcClient['rpc']>()
			.mockResolvedValueOnce({ data: [{ room_id: null, error: 'room_full' }], error: null })
			.mockResolvedValueOnce({
				data: [{ room_id: null, error: 'room_not_found' }],
				error: null
			});

		const full = await joinRoom('ABC234', 'Tiga', { rpc });
		const missing = await joinRoom('XYZ987', 'Tiga', { rpc });

		expect(full).toEqual({
			ok: false,
			code: 'room_full',
			message: mapRoomError('room_full')
		});
		expect(missing).toEqual({
			ok: false,
			code: 'room_not_found',
			message: mapRoomError('room_not_found')
		});
	});
});
