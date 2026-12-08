import * as v from 'valibot';
import {
	DISPLAY_NAME_MAX_LENGTH,
	PLAYER_COLORS,
	ROOM_CODE_ALPHABET,
	ROOM_CODE_LENGTH
} from '#lib/game/config.ts';
import { supabase } from '#lib/supabase.ts';

const ROOM_CODE_REGEX = new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`);

function hasNoControlChars(value: string): boolean {
	for (const ch of value) {
		const codePoint = ch.codePointAt(0) ?? 0;
		if (codePoint < 0x20 || codePoint === 0x7f) {
			return false;
		}
	}
	return true;
}

export const DisplayNameSchema = v.pipe(
	v.string(),
	v.check(hasNoControlChars),
	v.trim(),
	v.minLength(1),
	v.maxLength(DISPLAY_NAME_MAX_LENGTH)
);

export const RoomCodeSchema = v.pipe(
	v.string(),
	v.trim(),
	v.transform((value) => value.toUpperCase()),
	v.regex(ROOM_CODE_REGEX)
);

const CreateRoomRowSchema = v.object({
	room_id: v.string(),
	code: RoomCodeSchema
});

const JoinRoomRowSchema = v.object({
	room_id: v.nullable(v.string()),
	error: v.nullable(v.string())
});

const ERROR_MESSAGES: Record<string, string> = {
	room_not_found: 'Kode room tidak ketemu. Coba cek lagi ya.',
	room_full: 'Room ini sudah penuh berdua.',
	too_many_attempts: 'Terlalu cepat nih. Tunggu sebentar ya.',
	too_many_rooms: 'Kamu sudah punya beberapa room aktif. Pakai yang ada dulu ya.',
	not_enough_players: 'Tunggu pasanganmu masuk dulu.',
	round_in_progress: 'Ronde masih berjalan.',
	not_host: 'Hanya pembuat room yang bisa melakukan ini.',
	invalid_input: 'Periksa lagi nama atau kode room yang kamu masukkan ya.',
	not_authenticated: 'Sesi bermain belum siap. Coba muat ulang halaman ya.'
};

const FALLBACK_ERROR_MESSAGE = 'Ada yang salah. Coba lagi sebentar lagi.';

export function mapRoomError(code: string | null | undefined): string {
	if (!code) {
		return FALLBACK_ERROR_MESSAGE;
	}
	return ERROR_MESSAGES[code] ?? FALLBACK_ERROR_MESSAGE;
}

export type RpcClient = {
	rpc: (
		fn: string,
		args: Record<string, unknown>
	) => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
};

export type CreateRoomResult =
	{ ok: true; roomId: string; code: string } | { ok: false; code: string; message: string };

export type JoinRoomResult =
	{ ok: true; roomId: string } | { ok: false; code: string; message: string };

function extractFirstRow(data: unknown): unknown {
	return Array.isArray(data) ? data[0] : data;
}

export async function createRoom(
	displayName: string,
	client: RpcClient = supabase
): Promise<CreateRoomResult> {
	const parsedName = v.safeParse(DisplayNameSchema, displayName);
	if (!parsedName.success) {
		return { ok: false, code: 'invalid_input', message: mapRoomError('invalid_input') };
	}

	const { data, error } = await client.rpc('create_room', {
		p_display_name: parsedName.output,
		p_color: PLAYER_COLORS.host
	});

	if (error) {
		const code = error.message ?? 'unknown';
		return { ok: false, code, message: mapRoomError(code) };
	}

	const row = v.safeParse(CreateRoomRowSchema, extractFirstRow(data));
	if (!row.success) {
		console.error('Unexpected create_room response shape:', data);
		return { ok: false, code: 'unknown', message: mapRoomError('unknown') };
	}

	return { ok: true, roomId: row.output.room_id, code: row.output.code };
}

export async function joinRoom(
	rawCode: string,
	displayName: string,
	client: RpcClient = supabase
): Promise<JoinRoomResult> {
	const parsedName = v.safeParse(DisplayNameSchema, displayName);
	const parsedCode = v.safeParse(RoomCodeSchema, rawCode);
	if (!parsedName.success || !parsedCode.success) {
		return { ok: false, code: 'invalid_input', message: mapRoomError('invalid_input') };
	}

	const { data, error } = await client.rpc('join_room', {
		p_code: parsedCode.output,
		p_display_name: parsedName.output,
		p_color: PLAYER_COLORS.guest
	});

	if (error) {
		const code = error.message ?? 'unknown';
		return { ok: false, code, message: mapRoomError(code) };
	}

	const row = v.safeParse(JoinRoomRowSchema, extractFirstRow(data));
	if (!row.success) {
		console.error('Unexpected join_room response shape:', data);
		return { ok: false, code: 'unknown', message: mapRoomError('unknown') };
	}

	if (row.output.error) {
		return {
			ok: false,
			code: row.output.error,
			message: mapRoomError(row.output.error)
		};
	}

	if (!row.output.room_id) {
		return { ok: false, code: 'unknown', message: mapRoomError('unknown') };
	}

	return { ok: true, roomId: row.output.room_id };
}
