import { describe, expect, it } from 'vitest';
import { TAB_VARIANTS } from './config.ts';
import {
	buildPieces,
	edgeGeometryParams,
	edgesFit,
	mirrorVariant,
	trueCell,
	worldSideEdge
} from './shapes.ts';

describe('shapes', () => {
	it('computes pieceId row*cols+col and trueCell cleanly', () => {
		const pieces = buildPieces(42, 6, 4);
		expect(pieces).toHaveLength(24);

		for (const piece of pieces) {
			expect(piece.pieceId).toBe(piece.row * 6 + piece.col);
			expect(trueCell(piece.pieceId, 6)).toEqual({ col: piece.col, row: piece.row });
		}
	});

	it('produces deterministic identical pieces for the same seed and flat outer borders', () => {
		const cols = 6;
		const rows = 4;
		const a = buildPieces(20261208, cols, rows);
		const b = buildPieces(20261208, cols, rows);
		expect(a).toEqual(b);

		for (const piece of a) {
			const [top, right, bottom, left] = piece.edges;
			expect(top.polarity === 0).toBe(piece.row === 0);
			expect(right.polarity === 0).toBe(piece.col === cols - 1);
			expect(bottom.polarity === 0).toBe(piece.row === rows - 1);
			expect(left.polarity === 0).toBe(piece.col === 0);
		}
	});

	it('guarantees true neighbor seams fit and mirrorVariant is an involution matching geometry', () => {
		for (let variant = 0; variant < TAB_VARIANTS; variant += 1) {
			const mirrored = mirrorVariant(variant);
			expect(mirrorVariant(mirrored)).toBe(variant);

			const pA = edgeGeometryParams(variant);
			const pB = edgeGeometryParams(mirrored);
			expect(pA.tabCenter + pB.tabCenter).toBeCloseTo(1);
			expect(pA.headSize).toBe(pB.headSize);
			expect(pA.neckHalfWidth).toBe(pB.neckHalfWidth);
		}

		const cols = 9;
		const rows = 6;
		const pieces = buildPieces(777, cols, rows);
		for (let row = 0; row < rows; row += 1) {
			for (let col = 0; col < cols; col += 1) {
				const curr = pieces[row * cols + col];
				if (col + 1 < cols) {
					const rightNeighbor = pieces[row * cols + col + 1];
					expect(edgesFit(curr.edges[1], rightNeighbor.edges[3])).toBe(true);
				}
				if (row + 1 < rows) {
					const bottomNeighbor = pieces[(row + 1) * cols + col];
					expect(edgesFit(curr.edges[2], bottomNeighbor.edges[0])).toBe(true);
				}
			}
		}
	});

	it('maps world sides cleanly under 90-degree rotations', () => {
		const [corner] = buildPieces(11, 6, 4);
		expect(worldSideEdge(corner, 0, 0)).toBe(corner.edges[0]);
		expect(worldSideEdge(corner, 1, 1)).toBe(corner.edges[0]);
		expect(worldSideEdge(corner, 2, 2)).toBe(corner.edges[0]);
		expect(worldSideEdge(corner, 3, 3)).toBe(corner.edges[0]);
	});

	it('keeps accidental false-positive fit rate between 2% and 8% across a large sample', () => {
		const pieces = buildPieces(99991, 12, 8);
		const interiorEdges = pieces.flatMap((piece) =>
			piece.edges.filter((edge) => edge.polarity !== 0)
		);

		let pairs = 0;
		let matches = 0;
		for (let i = 0; i < interiorEdges.length; i += 1) {
			for (let j = i + 1; j < interiorEdges.length; j += 1) {
				pairs += 1;
				if (edgesFit(interiorEdges[i], interiorEdges[j])) {
					matches += 1;
				}
			}
		}

		const rate = matches / pairs;
		expect(rate).toBeGreaterThanOrEqual(0.02);
		expect(rate).toBeLessThanOrEqual(0.08);
	});
});
