import { edgeGeometryParams } from './shapes.ts';
import type { Edge, PieceShape } from './types.ts';

export type Point = { x: number; y: number };

export type CubicSegment = {
	kind: 'cubic';
	cp1: Point;
	cp2: Point;
	to: Point;
};

export type LineSegment = {
	kind: 'line';
	to: Point;
};

export type PathSegment = LineSegment | CubicSegment;

export type PieceOutline = {
	start: Point;
	segments: PathSegment[];
};

export const TAB_MARGIN_RATIO = 0.28;

function toWorldPoint(
	originX: number,
	originY: number,
	tx: number,
	ty: number,
	nx: number,
	ny: number,
	scale: number,
	u: number,
	v: number
): Point {
	return {
		x: originX + (tx * u + nx * v) * scale,
		y: originY + (ty * u + ny * v) * scale
	};
}

function buildEdgeSegments(edge: Edge, start: Point, end: Point, cellSize: number): PathSegment[] {
	if (edge.polarity === 0) {
		return [{ kind: 'line', to: { ...end } }];
	}

	const dx = end.x - start.x;
	const dy = end.y - start.y;
	const len = Math.hypot(dx, dy);
	const tx = dx / len;
	const ty = dy / len;
	// Clockwise boundary traversal means (ty, -tx) points outward from the square.
	const nx = ty;
	const ny = -tx;

	const { tabCenter: c, headSize: H, neckHalfWidth: N } = edgeGeometryParams(edge.variant);
	const p = edge.polarity;

	const pt = (u: number, v: number) =>
		toWorldPoint(start.x, start.y, tx, ty, nx, ny, cellSize, u, v);

	return [
		{
			kind: 'cubic',
			cp1: pt((c - N) * 0.52, 0),
			cp2: pt(c - N * 1.28, -0.03 * H * p),
			to: pt(c - N, 0.05 * H * p)
		},
		{
			kind: 'cubic',
			cp1: pt(c - N * 0.62, 0.2 * H * p),
			cp2: pt(c - H * 1.05, 0.36 * H * p),
			to: pt(c - H * 0.95, 0.68 * H * p)
		},
		{
			kind: 'cubic',
			cp1: pt(c - H * 0.84, 1.02 * H * p),
			cp2: pt(c - H * 0.45, 1.16 * H * p),
			to: pt(c, 1.16 * H * p)
		},
		{
			kind: 'cubic',
			cp1: pt(c + H * 0.45, 1.16 * H * p),
			cp2: pt(c + H * 0.84, 1.02 * H * p),
			to: pt(c + H * 0.95, 0.68 * H * p)
		},
		{
			kind: 'cubic',
			cp1: pt(c + H * 1.05, 0.36 * H * p),
			cp2: pt(c + N * 0.62, 0.2 * H * p),
			to: pt(c + N, 0.05 * H * p)
		},
		{
			kind: 'cubic',
			cp1: pt(c + N * 1.28, -0.03 * H * p),
			cp2: pt(1 - (1 - (c + N)) * 0.52, 0),
			to: { ...end }
		}
	];
}

export function buildPieceOutline(
	piece: PieceShape,
	cellSize: number,
	originX = 0,
	originY = 0
): PieceOutline {
	const corners: [Point, Point, Point, Point] = [
		{ x: originX, y: originY },
		{ x: originX + cellSize, y: originY },
		{ x: originX + cellSize, y: originY + cellSize },
		{ x: originX, y: originY + cellSize }
	];

	const segments: PathSegment[] = [];
	for (let side = 0; side < 4; side += 1) {
		const start = corners[side];
		const end = corners[(side + 1) % 4];
		segments.push(...buildEdgeSegments(piece.edges[side], start, end, cellSize));
	}

	return {
		start: corners[0],
		segments
	};
}

export function buildEdgeSegmentsSampledForTest(
	edge: Edge,
	start: Point,
	end: Point,
	cellSize: number
): PathSegment[] {
	return buildEdgeSegments(edge, start, end, cellSize);
}
