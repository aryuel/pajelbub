import { BOARD } from '#lib/game/config.ts';
import { buildPieceOutline, TAB_MARGIN_RATIO, type PieceOutline } from '#lib/game/geometry.ts';
import type { PieceShape } from '#lib/game/types.ts';

export type CoverCropRect = {
	sx: number;
	sy: number;
	sw: number;
	sh: number;
};

export type PieceBitmapEntry = {
	pieceId: number;
	canvas: HTMLCanvasElement;
	width: number;
	height: number;
	cellSize: number;
	margin: number;
};

export function computeCoverCrop(
	imageWidth: number,
	imageHeight: number,
	targetAspect = BOARD.width / BOARD.height
): CoverCropRect {
	if (imageWidth <= 0 || imageHeight <= 0 || targetAspect <= 0) {
		throw new RangeError('Image dimensions and target aspect must be positive');
	}
	const srcAspect = imageWidth / imageHeight;
	if (srcAspect > targetAspect) {
		const sw = imageHeight * targetAspect;
		return {
			sx: (imageWidth - sw) / 2,
			sy: 0,
			sw,
			sh: imageHeight
		};
	}
	const sh = imageWidth / targetAspect;
	return {
		sx: 0,
		sy: (imageHeight - sh) / 2,
		sw: imageWidth,
		sh
	};
}

export type PathTraceContext = Pick<
	CanvasRenderingContext2D,
	'beginPath' | 'moveTo' | 'lineTo' | 'bezierCurveTo' | 'closePath'
>;

export function traceOutlineOnContext(ctx: PathTraceContext, outline: PieceOutline): void {
	ctx.beginPath();
	ctx.moveTo(outline.start.x, outline.start.y);
	for (const seg of outline.segments) {
		if (seg.kind === 'line') {
			ctx.lineTo(seg.to.x, seg.to.y);
		} else {
			ctx.bezierCurveTo(seg.cp1.x, seg.cp1.y, seg.cp2.x, seg.cp2.y, seg.to.x, seg.to.y);
		}
	}
	ctx.closePath();
}

export function renderPieceBitmaps(
	source: CanvasImageSource & { width: number; height: number },
	pieces: readonly PieceShape[],
	cols: number
): Map<number, PieceBitmapEntry> {
	const cellSize = BOARD.width / cols;
	const margin = Math.ceil(cellSize * TAB_MARGIN_RATIO);
	const bitmapSize = Math.ceil(cellSize + margin * 2);
	const crop = computeCoverCrop(source.width, source.height, BOARD.width / BOARD.height);
	const bitmaps = new Map<number, PieceBitmapEntry>();

	for (const piece of pieces) {
		const canvas = document.createElement('canvas');
		canvas.width = bitmapSize;
		canvas.height = bitmapSize;
		const ctx = canvas.getContext('2d');
		if (!ctx) {
			throw new Error('Could not obtain 2D context for piece bitmap');
		}

		const outline = buildPieceOutline(piece, cellSize, margin, margin);
		traceOutlineOnContext(ctx, outline);

		ctx.save();
		ctx.clip();

		const destX = margin - piece.col * cellSize;
		const destY = margin - piece.row * cellSize;
		// Draw the continuous 3:2 cropped image aligned to the piece cell so protruding tabs seamlessly sample adjacent pixels.
		ctx.drawImage(
			source,
			crop.sx,
			crop.sy,
			crop.sw,
			crop.sh,
			destX,
			destY,
			BOARD.width,
			BOARD.height
		);

		// Subtle cardboard edge highlight (top-left inner) and thickness bevel (bottom-right inner).
		ctx.translate(1, 1);
		traceOutlineOnContext(ctx, outline);
		ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
		ctx.lineWidth = 2;
		ctx.stroke();

		ctx.translate(-2.5, -2.5);
		traceOutlineOnContext(ctx, outline);
		ctx.strokeStyle = 'rgba(35, 25, 32, 0.25)';
		ctx.lineWidth = 2;
		ctx.stroke();

		ctx.restore();

		bitmaps.set(piece.pieceId, {
			pieceId: piece.pieceId,
			canvas,
			width: bitmapSize,
			height: bitmapSize,
			cellSize,
			margin
		});
	}

	return bitmaps;
}
