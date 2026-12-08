import { describe, expect, it, vi } from 'vitest';
import { buildPieceOutline } from '#lib/game/geometry.ts';
import { buildPieces } from '#lib/game/shapes.ts';
import { computeCoverCrop, traceOutlineOnContext, type PathTraceContext } from './piece-bitmap.ts';

describe('piece-bitmap helpers', () => {
	it('computes 3:2 cover crop centered along width or height', () => {
		expect(computeCoverCrop(1600, 900)).toEqual({
			sx: 125,
			sy: 0,
			sw: 1350,
			sh: 900
		});

		expect(computeCoverCrop(900, 1200)).toEqual({
			sx: 0,
			sy: 300,
			sw: 900,
			sh: 600
		});

		expect(computeCoverCrop(1200, 800)).toEqual({
			sx: 0,
			sy: 0,
			sw: 1200,
			sh: 800
		});
	});

	it('traces line and cubic bezier segments onto a 2D context', () => {
		const [piece] = buildPieces(42, 6, 4);
		const outline = buildPieceOutline(piece, 200, 56, 56);
		const beginPath = vi.fn();
		const moveTo = vi.fn();
		const lineTo = vi.fn();
		const bezierCurveTo = vi.fn();
		const closePath = vi.fn();

		const ctx: PathTraceContext = {
			beginPath,
			moveTo,
			lineTo,
			bezierCurveTo,
			closePath
		};

		traceOutlineOnContext(ctx, outline);

		expect(beginPath).toHaveBeenCalledTimes(1);
		expect(moveTo).toHaveBeenCalledWith(outline.start.x, outline.start.y);
		expect(closePath).toHaveBeenCalledTimes(1);
		expect(lineTo.mock.calls.length + bezierCurveTo.mock.calls.length).toBe(
			outline.segments.length
		);
	});
});
