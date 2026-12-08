<script lang="ts">
	type PlayerId = 1 | 2;

	let isLifted = $state(false);
	let rotationDeg = $state(0);
	let activePlayer = $state<PlayerId>(1);

	const pieceLabel = $derived(isLifted ? 'Kepingan diangkat' : 'Kepingan di meja');
	const playerLabel = $derived(activePlayer === 1 ? 'Pemain 1' : 'Pemain 2');

	function toggleLift() {
		isLifted = !isLifted;
	}

	function rotatePiece90() {
		rotationDeg = (rotationDeg + 90) % 360;
	}
</script>

<svelte:head>
	<title>Couple Jigsaw: Pratinjau Desain</title>
</svelte:head>

<div class="min-h-dvh bg-bg text-ink">
	<header class="border-b border-line bg-surface">
		<div class="mx-auto flex max-w-2xl items-center justify-between gap-4 px-4 py-3">
			<span class="font-display text-lg font-semibold text-ink">Couple Jigsaw</span>
			<span class="font-display text-lg font-semibold text-ink tabular-nums">03:12</span>
		</div>
	</header>

	<main class="mx-auto max-w-2xl px-4 py-6 sm:py-10">
		<section aria-labelledby="preview-title">
			<h1 id="preview-title" class="font-display text-xl font-semibold text-ink sm:text-2xl">
				Meja puzzle berdua
			</h1>
			<p class="mt-2 max-w-prose text-base text-ink-muted">
				Pratinjau token desain untuk fase setup: permukaan putih lembut, aksen rose pink, dan
				kepingan karton interaktif.
			</p>
		</section>

		<section
			class="mt-6 rounded-lg border border-line bg-surface p-4 sm:p-6"
			aria-labelledby="board-title"
		>
			<div class="flex flex-wrap items-center justify-between gap-3">
				<h2 id="board-title" class="text-base font-bold text-ink">Papan contoh 3:2</h2>
				<span class="text-sm font-medium text-ink-muted" aria-live="polite">
					{pieceLabel} ({rotationDeg}°, {playerLabel})
				</span>
			</div>

			<div
				class="mt-4 flex aspect-3/2 flex-col items-center justify-center rounded-md border-2 border-frame bg-table p-4"
			>
				<button
					type="button"
					onclick={toggleLift}
					aria-pressed={isLifted}
					aria-label="Angkat atau letakkan kepingan contoh"
					class={[
						'flex size-24 items-center justify-center rounded-sm border-2 bg-surface transition-[rotate,scale,box-shadow] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-95',
						isLifted ? 'scale-105 shadow-lift' : 'shadow-rest',
						activePlayer === 1 ? 'border-player-1' : 'border-player-2'
					]}
					style:rotate={`${rotationDeg}deg`}
				>
					<svg
						viewBox="0 0 64 64"
						class={['size-14', activePlayer === 1 ? 'text-player-1' : 'text-player-2']}
						aria-hidden="true"
					>
						<path
							fill="currentColor"
							fill-opacity="0.14"
							stroke="currentColor"
							stroke-width="2.5"
							stroke-linejoin="round"
							d="M14 16h12a6 6 0 1 1 12 0h12v12a6 6 0 1 0 0 12v12H14V40a6 6 0 1 1 0-12V16Z"
						/>
					</svg>
				</button>
				<span class="mt-3 text-sm font-medium text-ink-muted">
					Ketuk kepingan untuk angkat atau letakkan
				</span>
			</div>

			<div class="mt-5 flex flex-wrap items-center justify-between gap-3">
				<div class="flex flex-wrap items-center gap-2" role="group" aria-label="Pilih pemain">
					<button
						type="button"
						onclick={() => (activePlayer = 1)}
						aria-pressed={activePlayer === 1}
						class={[
							'min-h-11 rounded-md border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:bg-surface-muted',
							activePlayer === 1
								? 'border-player-1 bg-accent-soft text-accent-hover'
								: 'border-border-control bg-surface text-ink hover:bg-surface-muted'
						]}
					>
						Pemain 1
					</button>
					<button
						type="button"
						onclick={() => (activePlayer = 2)}
						aria-pressed={activePlayer === 2}
						class={[
							'min-h-11 rounded-md border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:bg-surface-muted',
							activePlayer === 2
								? 'border-player-2 bg-surface-muted text-player-2'
								: 'border-border-control bg-surface text-ink hover:bg-surface-muted'
						]}
					>
						Pemain 2
					</button>
				</div>

				<button
					type="button"
					onclick={rotatePiece90}
					class="min-h-11 rounded-md bg-accent px-5 py-2.5 text-base font-bold text-surface transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:bg-accent-hover"
				>
					Putar 90°
				</button>
			</div>
		</section>
	</main>
</div>
