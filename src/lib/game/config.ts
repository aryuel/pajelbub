export const WORLD = {
	width: 1200,
	height: 1800
} as const;

export const BOARD = {
	x: 0,
	y: 0,
	width: 1200,
	height: 800
} as const;

export const PILE = {
	x: 0,
	y: 840,
	width: 1200,
	height: 960
} as const;

export const DIFFICULTIES = {
	easy: { cols: 6, rows: 4 },
	medium: { cols: 9, rows: 6 },
	hard: { cols: 12, rows: 8 }
} as const;

export type Difficulty = keyof typeof DIFFICULTIES;

export const DEFAULT_DIFFICULTY: Difficulty = 'easy';

export const TAB_POSITIONS = 4;
export const TAB_SIZES = 3;
export const TAB_VARIANTS = TAB_POSITIONS * TAB_SIZES;

/** Fraction of a cell's size within which a dropped piece snaps to its neighbor. */
export const SNAP_TOLERANCE = 0.18;

/** Pointer hold duration (ms) required to detach a single piece from a merged group. */
export const DETACH_HOLD_MS = 450;

/** Pointer movement (px) that promotes a press into a drag rather than tap or hold. */
export const DRAG_THRESHOLD_PX = 6;

export const ROTATE_CONTROLS_TIMEOUT_MS = 3000;
export const ROTATE_ANIMATION_MS = 180;
export const SNAP_SLIDE_MS = 90;
export const REJECT_PUSH_MS = 160;

/** Minimum interval (ms) between outgoing `move` broadcast events (20 Hz). */
export const MOVE_THROTTLE_MS = 50;

export const EMOJI_COOLDOWN_MS = 300;
export const CHAT_COOLDOWN_MS = 1000;
export const CHAT_MAX_LENGTH = 200;
export const DISPLAY_NAME_MAX_LENGTH = 20;

export const ROOM_CODE_LENGTH = 6;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_MAX_MEMBERS = 2;

export const PLAYER_COLORS = {
	host: '#CC3167',
	guest: '#2D677B'
} as const;

export const SNAPSHOT_DEBOUNCE_MS = 5000;
export const PEER_OFFLINE_PAUSE_MS = 30000;
export const ROUND_COORDINATE_DECIMALS = 1;
