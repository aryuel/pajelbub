export type Polarity = 1 | -1 | 0;

export type Edge = {
	polarity: Polarity;
	variant: number;
};

/** Clockwise sides on a piece or cell: 0 = top, 1 = right, 2 = bottom, 3 = left. */
export type Side = 0 | 1 | 2 | 3;

export type Rotation = 0 | 1 | 2 | 3;

export type PieceShape = {
	pieceId: number;
	row: number;
	col: number;
	edges: readonly [Edge, Edge, Edge, Edge];
};

export type Member = {
	pieceId: number;
	gx: number;
	gy: number;
	rot: Rotation;
};

export type Group = {
	id: number;
	x: number;
	y: number;
	z: number;
	members: Member[];
	lockedBy: string | null;
};
