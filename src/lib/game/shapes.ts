import { TAB_POSITIONS, TAB_SIZES, TAB_VARIANTS } from './config.ts';
import { createPrng } from './prng.ts';
import type { Edge, PieceShape, Polarity, Rotation, Side } from './types.ts';

export type EdgeGeometryParams = {
	/** Normalized position along the clockwise edge (symmetric around 0.5). */
	tabCenter: number;
	/** Normalized head radius / bulb width relative to cell size. */
	headSize: number;
	/** Normalized neck half-width relative to cell size. */
	neckHalfWidth: number;
};

const TAB_CENTER_POSITIONS = [0.41, 0.47, 0.53, 0.59] as const;
const TAB_SIZE_PROFILES = [
	{ headSize: 0.165, neckHalfWidth: 0.068 },
	{ headSize: 0.19, neckHalfWidth: 0.082 },
	{ headSize: 0.215, neckHalfWidth: 0.096 }
] as const;

const FLAT_EDGE: Edge = { polarity: 0, variant: 0 };

export function trueCell(pieceId: number, cols: number): { col: number; row: number } {
	if (!Number.isInteger(cols) || cols <= 0) {
		throw new RangeError(`cols must be a positive integer, received ${cols}`);
	}
	if (!Number.isInteger(pieceId) || pieceId < 0) {
		throw new RangeError(`pieceId must be a non-negative integer, received ${pieceId}`);
	}
	return {
		col: pieceId % cols,
		row: Math.floor(pieceId / cols)
	};
}

export function mirrorVariant(variant: number): number {
	if (!Number.isInteger(variant) || variant < 0 || variant >= TAB_VARIANTS) {
		throw new RangeError(`variant must be in 0..${TAB_VARIANTS - 1}, received ${variant}`);
	}
	const posIdx = Math.floor(variant / TAB_SIZES);
	const sizeIdx = variant % TAB_SIZES;
	return (TAB_POSITIONS - 1 - posIdx) * TAB_SIZES + sizeIdx;
}

export function edgeGeometryParams(variant: number): EdgeGeometryParams {
	if (!Number.isInteger(variant) || variant < 0 || variant >= TAB_VARIANTS) {
		throw new RangeError(`variant must be in 0..${TAB_VARIANTS - 1}, received ${variant}`);
	}
	const posIdx = Math.floor(variant / TAB_SIZES);
	const sizeIdx = variant % TAB_SIZES;
	const profile = TAB_SIZE_PROFILES[sizeIdx];
	return {
		tabCenter: TAB_CENTER_POSITIONS[posIdx],
		headSize: profile.headSize,
		neckHalfWidth: profile.neckHalfWidth
	};
}

export function edgesFit(a: Edge, b: Edge): boolean {
	return (
		a.polarity !== 0 && a.polarity + b.polarity === 0 && a.variant === mirrorVariant(b.variant)
	);
}

export function worldSideEdge(piece: PieceShape, rot: Rotation, worldSide: Side): Edge {
	return piece.edges[((worldSide - rot + 4) % 4) as Side];
}

export function buildPieces(seed: number, cols: number, rows: number): PieceShape[] {
	if (!Number.isInteger(cols) || cols <= 0 || !Number.isInteger(rows) || rows <= 0) {
		throw new RangeError(`cols and rows must be positive integers (${cols}x${rows})`);
	}

	const rng = createPrng(seed);
	const pieces: PieceShape[] = [];

	// Horizontal seams: between (row - 1, col) bottom and (row, col) top.
	const horizontalBottom: Edge[][] = Array.from({ length: rows - 1 }, () =>
		Array.from({ length: cols }, () => {
			const polarity: Polarity = rng.next() < 0.5 ? 1 : -1;
			const variant = rng.nextInt(0, TAB_VARIANTS);
			return { polarity, variant };
		})
	);

	// Vertical seams: between (row, col - 1) right and (row, col) left.
	const verticalRight: Edge[][] = Array.from({ length: rows }, () =>
		Array.from({ length: cols - 1 }, () => {
			const polarity: Polarity = rng.next() < 0.5 ? 1 : -1;
			const variant = rng.nextInt(0, TAB_VARIANTS);
			return { polarity, variant };
		})
	);

	for (let row = 0; row < rows; row += 1) {
		for (let col = 0; col < cols; col += 1) {
			const top: Edge =
				row === 0
					? FLAT_EDGE
					: {
							polarity: -horizontalBottom[row - 1][col].polarity as Polarity,
							variant: mirrorVariant(horizontalBottom[row - 1][col].variant)
						};
			const right: Edge = col === cols - 1 ? FLAT_EDGE : verticalRight[row][col];
			const bottom: Edge = row === rows - 1 ? FLAT_EDGE : horizontalBottom[row][col];
			const left: Edge =
				col === 0
					? FLAT_EDGE
					: {
							polarity: -verticalRight[row][col - 1].polarity as Polarity,
							variant: mirrorVariant(verticalRight[row][col - 1].variant)
						};

			pieces.push({
				pieceId: row * cols + col,
				row,
				col,
				edges: [top, right, bottom, left]
			});
		}
	}

	return pieces;
}
