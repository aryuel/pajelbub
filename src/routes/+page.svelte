<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import logoSvg from '#lib/assets/logo.svg';
	import RoomCodeInput from '#lib/components/RoomCodeInput.svelte';
	import { DISPLAY_NAME_MAX_LENGTH, ROOM_CODE_LENGTH } from '#lib/game/config.ts';
	import { authStore } from '#lib/session/auth.svelte.ts';
	import { DISPLAY_NAME_STORAGE_KEY, normalizeDisplayName } from '#lib/session/lobby-helpers.ts';
	import { createRoom, joinRoom, mapRoomError } from '#lib/session/room-rpc.ts';

	let displayName = $state('');
	let roomCode = $state('');
	let nameError = $state('');
	let createError = $state('');
	let joinError = $state('');
	let pendingAction = $state<'create' | 'join' | null>(null);
	let nameInputRef = $state<HTMLInputElement | null>(null);

	const trimmedName = $derived(normalizeDisplayName(displayName));
	const isAuthLoading = $derived(authStore.status === 'loading');
	const isSubmitting = $derived(pendingAction !== null);
	const isBusy = $derived(isAuthLoading || isSubmitting);

	onMount(() => {
		try {
			const saved = window.localStorage.getItem(DISPLAY_NAME_STORAGE_KEY);
			if (saved) {
				displayName = saved.slice(0, DISPLAY_NAME_MAX_LENGTH);
			}
		} catch {
			// Ignore restricted storage contexts (private browsing).
		}
	});

	function persistDisplayName(name: string) {
		try {
			window.localStorage.setItem(DISPLAY_NAME_STORAGE_KEY, name);
		} catch {
			// Storage persistence is optional.
		}
	}

	async function ensureReadySession(): Promise<boolean> {
		if (authStore.status === 'ready' && authStore.userId) {
			return true;
		}
		await authStore.ensureSession();
		return authStore.status === 'ready' && Boolean(authStore.userId);
	}

	function validateDisplayName(): string | null {
		if (!trimmedName) {
			nameError = 'Masukkan nama tampilanmu dulu ya.';
			nameInputRef?.focus();
			return null;
		}
		nameError = '';
		return trimmedName;
	}

	async function handleCreateRoom() {
		createError = '';
		joinError = '';

		const validName = validateDisplayName();
		if (!validName) {
			return;
		}

		pendingAction = 'create';
		try {
			const sessionReady = await ensureReadySession();
			if (!sessionReady) {
				createError = mapRoomError('not_authenticated');
				return;
			}

			persistDisplayName(validName);
			const result = await createRoom(validName);
			if (!result.ok) {
				createError = result.message;
				return;
			}

			await goto(resolve('/room/[code]', { code: result.code }));
		} finally {
			pendingAction = null;
		}
	}

	async function handleJoinRoom(event: SubmitEvent) {
		event.preventDefault();
		createError = '';
		joinError = '';

		const validName = validateDisplayName();
		if (!validName) {
			return;
		}

		if (roomCode.length !== ROOM_CODE_LENGTH) {
			joinError = `Masukkan ${ROOM_CODE_LENGTH} karakter kode room terlebih dahulu.`;
			return;
		}

		pendingAction = 'join';
		try {
			const sessionReady = await ensureReadySession();
			if (!sessionReady) {
				joinError = mapRoomError('not_authenticated');
				return;
			}

			persistDisplayName(validName);
			const result = await joinRoom(roomCode, validName);
			if (!result.ok) {
				joinError = result.message;
				return;
			}

			await goto(resolve('/room/[code]', { code: roomCode }));
		} finally {
			pendingAction = null;
		}
	}
</script>

<svelte:head>
	<title>Couple Jigsaw: Lobby</title>
</svelte:head>

<div class="min-h-dvh bg-bg text-ink">
	<header class="border-b border-line bg-surface">
		<div class="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
			<a
				href={resolve('/')}
				class="inline-flex min-h-11 items-center gap-2.5 rounded-sm font-display text-lg font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			>
				<img src={logoSvg} alt="" width="32" height="32" class="size-8 shrink-0" />
				<span>Couple Jigsaw</span>
			</a>
			<span class="text-sm font-semibold text-ink-muted" aria-live="polite">
				{isAuthLoading ? 'Menyiapkan sesi…' : 'Siap bermain'}
			</span>
		</div>
	</header>

	<main class="mx-auto max-w-4xl px-4 py-5 sm:px-6 sm:py-8 lg:py-12">
		<div class="lg:grid lg:grid-cols-[1fr_1.15fr] lg:items-start lg:gap-10">
			<section aria-labelledby="lobby-title">
				<h1 id="lobby-title" class="font-display text-xl font-semibold text-ink sm:text-2xl">
					Meja puzzle berdua
				</h1>
				<p class="mt-2 max-w-prose text-base text-ink-muted">
					Susun satu foto bersama dari dua layar. Buat room baru untuk mengundang pasanganmu, atau
					masukkan 6 karakter kode room yang sudah dibagikan.
				</p>

				<div class="mt-5 rounded-lg border border-line bg-surface p-4 shadow-rest sm:mt-6 sm:p-5">
					<div class="flex items-baseline justify-between gap-3">
						<label for="display-name" class="text-sm font-bold text-ink">Nama tampilan</label>
						<span class="text-xs font-semibold text-ink-muted tabular-nums">
							{trimmedName.length}/{DISPLAY_NAME_MAX_LENGTH}
						</span>
					</div>
					<input
						bind:this={nameInputRef}
						id="display-name"
						type="text"
						maxlength={DISPLAY_NAME_MAX_LENGTH}
						autocomplete="nickname"
						placeholder="Nama panggilanmu"
						bind:value={displayName}
						oninput={() => {
							if (nameError) nameError = '';
						}}
						aria-invalid={Boolean(nameError)}
						aria-describedby={nameError ? 'name-error name-help' : 'name-help'}
						class="mt-2 min-h-12 w-full rounded-md border-2 border-border-control bg-surface px-3.5 py-2 text-base font-medium text-ink transition-colors placeholder:text-ink-muted/80 hover:border-frame-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
					/>
					<p id="name-help" class="mt-2 text-sm text-ink-muted">
						Maksimal {DISPLAY_NAME_MAX_LENGTH} karakter. Warna pemain ditetapkan otomatis saat masuk room.
					</p>
					{#if nameError}
						<p
							id="name-error"
							role="alert"
							class="mt-2 rounded-sm bg-accent-soft px-3 py-2 text-sm font-semibold text-accent-hover"
						>
							{nameError}
						</p>
					{/if}
				</div>

				<div class="mt-5 rounded-lg border border-line bg-surface p-4 shadow-rest sm:p-5">
					<h2 class="font-display text-lg font-semibold text-ink">Mulai room baru</h2>
					<p class="mt-1 text-sm text-ink-muted">
						Kamu langsung mendapat kode 6 karakter untuk dibagikan ke pasanganmu.
					</p>
					<button
						type="button"
						onclick={handleCreateRoom}
						disabled={isBusy}
						class="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-md bg-accent px-5 py-2.5 text-base font-bold text-surface transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:bg-accent-hover disabled:bg-frame-dark"
					>
						{#if pendingAction === 'create'}
							Membuat room…
						{:else if isAuthLoading}
							Menyiapkan sesi…
						{:else}
							Buat room
						{/if}
					</button>
					{#if createError}
						<p
							role="alert"
							class="mt-3 rounded-sm bg-accent-soft px-3 py-2 text-sm font-semibold text-accent-hover"
						>
							{createError}
						</p>
					{/if}
				</div>
			</section>

			<section
				aria-labelledby="join-title"
				class="mt-5 rounded-lg border border-border-control/45 bg-surface-muted p-4 sm:p-6 lg:mt-0"
			>
				<h2 id="join-title" class="font-display text-lg font-semibold text-ink">
					Sudah punya kode?
				</h2>
				<p class="mt-1 text-sm text-ink-muted">
					Masukkan kode dari pasanganmu untuk bergabung ke room yang sama.
				</p>

				<form onsubmit={handleJoinRoom} class="mt-5" novalidate>
					<RoomCodeInput
						bind:value={roomCode}
						disabled={isSubmitting}
						describedBy={joinError ? 'join-error' : undefined}
					/>

					<button
						type="submit"
						disabled={isBusy}
						class="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-md bg-ink px-5 py-2.5 text-base font-bold text-surface transition-colors hover:bg-ink/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:bg-ink/85 disabled:bg-frame-dark"
					>
						{#if pendingAction === 'join'}
							Membuka room…
						{:else if isAuthLoading}
							Menyiapkan sesi…
						{:else}
							Masuk dengan kode
						{/if}
					</button>

					{#if joinError}
						<p
							id="join-error"
							role="alert"
							class="mt-3 rounded-sm border border-line bg-surface px-3.5 py-2.5 text-sm font-semibold text-accent-hover"
						>
							{joinError}
						</p>
					{/if}
				</form>
			</section>
		</div>
	</main>
</div>
