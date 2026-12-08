import { describe, expect, it } from 'vitest';
import { TAB_VARIANTS } from './config.ts';
import {
	buildEdgeSegmentsSampledForTest,
	buildPieceOutline,
	type PathSegment,
	type Point
} from './geometry.ts';
import { buildPieces, mirrorVariant } from './shapes.ts';

function evalCubic(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
	const u = 1 - t;
	const tt = t * t;
	const uu = u * u;
	const uuu = uu * u;
	const ttt = tt * t;
	return {
		x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
		y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y
	};
}

function samplePath(start: Point, segments: PathSegment[], stepsPerSeg = 16): Point[] {
	const points: Point[] = [];
	let current = start;
	for (const seg of segments) {
		for (let i = 0; i <= stepsPerSeg; i += 1) {
			const t = i / stepsPerSeg;
			if (seg.kind === 'line') {
				points.push({
					x: current.x + (seg.to.x - current.x) * t,
					y: current.y + (seg.to.y - current.y) * t
				});
			} else {
				points.push(evalCubic(current, seg.cp1, seg.cp2, seg.to, t));
			}
		}
		current = seg.to;
	}
	return points;
}

describe('piece bezier geometry', () => {
	it('aligns mirrored tab and slot curves bit-for-bit along shared seams', () => {
		const cellSize = 200;

		for (let variant = 0; variant < TAB_VARIANTS; variant += 1) {
			const tabSegs = buildEdgeSegmentsSampledForTest(
				{ polarity: 1, variant },
				{ x: 200, y: 0 },
				{ x: 200, y: 200 },
				cellSize
			);
			const slotSegs = buildEdgeSegmentsSampledForTest(
				{ polarity: -1, variant: mirrorVariant(variant) },
				{ x: 200, y: 200 },
				{ x: 200, y: 0 },
				cellSize
			);

			const tabPts = samplePath({ x: 200, y: 0 }, tabSegs);
			const slotPts = samplePath({ x: 200, y: 200 }, slotSegs).reverse();

			expect(tabPts).toHaveLength(slotPts.length);
			for (let i = 0; i < tabPts.length; i += 1) {
				expect(tabPts[i].x).toBeCloseTo(slotPts[i].x, 10);
				expect(tabPts[i].y).toBeCloseTo(slotPts[i].y, 10);
			}
		}
	});

	it('closes piece outlines cleanly back at the origin and stays within tab margins', () => {
		const cellSize = 200;
		const pieces = buildPieces(42, 6, 4);

		for (const piece of pieces) {
			const outline = buildPieceOutline(piece, cellSize, 56, 56);
			expect(outline.segments.length).toBeGreaterThanOrEqual(4);
			const last = outline.segments[outline.segments.length - 1];
			expect(last.to.x).toBeCloseTo(outline.start.x, 10);
			expect(last.to.y).toBeCloseTo(outline.start.y, 10);

			for (const pt of samplePath(outline.start, outline.segments, 8)) {
				expect(pt.x).toBeGreaterThan(0);
				expect(pt.x).toBeLessThan(cellSize + 112);
				expect(pt.y).toBeGreaterThan(0);
				expect(pt.y).toBeLessThan(cellSize + 112);
			}
		}
	});
});
