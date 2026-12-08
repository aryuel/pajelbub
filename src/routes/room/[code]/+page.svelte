<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ActionIcon from '#lib/components/ActionIcon.svelte';
	import logoSvg from '#lib/assets/logo.svg';
	import { DISPLAY_NAME_MAX_LENGTH } from '#lib/game/config.ts';
	import { authStore } from '#lib/session/auth.svelte.ts';
	import {
		DISPLAY_NAME_STORAGE_KEY,
		normalizeDisplayName,
		sanitizeRoomCodeInput
	} from '#lib/session/lobby-helpers.ts';
	import { createRoomLobbyStore } from '#lib/session/room-lobby.svelte.ts';
	import { joinRoom, mapRoomError } from '#lib/session/room-rpc.ts';

	const lobby = createRoomLobbyStore();

	let directName = $state('');
	let directJoinError = $state('');
	let isJoining = $state(false);
	let feedbackMessage = $state('');
	let feedbackKind = $state<'copy' | 'share' | null>(null);
	let feedbackTimer: ReturnType<typeof setTimeout> | null = null;
	let nameInputRef = $state<HTMLInputElement | null>(null);

	const routeCode = $derived(sanitizeRoomCodeInput(page.params.code ?? ''));
	const displayCode = $derived(
		lobby.room?.code ?? (routeCode || (page.params.code ?? '').toUpperCase())
	);

	const hostMember = $derived.by(() => {
		const currentRoom = lobby.room;
		if (!currentRoom) return null;
		return lobby.members.find((member) => member.userId === currentRoom.hostId) ?? null;
	});

	const guestMember = $derived.by(() => {
		const currentRoom = lobby.room;
		if (!currentRoom) return null;
		return lobby.members.find((member) => member.userId !== currentRoom.hostId) ?? null;
	});

	const guestPresence = $derived.by(() => {
		const currentRoom = lobby.room;
		if (!currentRoom) return null;
		return lobby.onlineEntries.find((entry) => entry.userId !== currentRoom.hostId) ?? null;
	});

	const isHostOnline = $derived(
		Boolean(lobby.room && lobby.onlineUserIds.includes(lobby.room.hostId))
	);

	const guestDisplayName = $derived(guestMember?.displayName ?? guestPresence?.name ?? null);
	const isGuestKnown = $derived(Boolean(guestDisplayName));
	const isGuestOnline = $derived(
		Boolean(
			(guestMember && lobby.onlineUserIds.includes(guestMember.userId)) ||
			(guestPresence && lobby.onlineUserIds.includes(guestPresence.userId))
		)
	);

	onMount(() => {
		try {
			const saved = window.localStorage.getItem(DISPLAY_NAME_STORAGE_KEY);
			if (saved) {
				directName = saved.slice(0, DISPLAY_NAME_MAX_LENGTH);
			}
		} catch {
			// Storage persistence is optional.
		}
	});

	$effect(() => {
		const userId = authStore.userId;
		const codeParam = page.params.code ?? '';
		if (authStore.status === 'ready' && userId && codeParam) {
			void lobby.load(codeParam, userId);
		}
		return () => {
			lobby.disconnect();
		};
	});

	onDestroy(() => {
		if (feedbackTimer) {
			clearTimeout(feedbackTimer);
		}
		lobby.disconnect();
	});

	function showFeedback(kind: 'copy' | 'share', message: string) {
		feedbackKind = kind;
		feedbackMessage = message;
		if (feedbackTimer) {
			clearTimeout(feedbackTimer);
		}
		feedbackTimer = setTimeout(() => {
			feedbackKind = null;
			feedbackMessage = '';
		}, 2400);
	}

	async function copyRoomCode() {
		const code = lobby.room?.code;
		if (!code) return;
		try {
			await navigator.clipboard.writeText(code);
			showFeedback('copy', 'Kode room berhasil disalin.');
		} catch {
			showFeedback('copy', 'Tidak bisa menyalin otomatis. Salin kode secara manual ya.');
		}
	}

	async function shareRoomInvite() {
		const code = lobby.room?.code;
		if (!code) return;
		const inviteUrl = `${window.location.origin}/room/${code}`;
		if (typeof navigator.share === 'function') {
			try {
				await navigator.share({
					title: 'Couple Jigsaw',
					text: `Gabung ke room puzzle kita dengan kode ${code}`,
					url: inviteUrl
				});
				showFeedback('share', 'Undangan room dibagikan.');
				return;
			} catch (err) {
				if (err instanceof Error && err.name === 'AbortError') {
					return;
				}
			}
		}

		try {
			await navigator.clipboard.writeText(inviteUrl);
			showFeedback('share', 'Tautan undangan disalin ke papan klip.');
		} catch {
			showFeedback('share', 'Salin tautan atau kode di atas untuk dibagikan.');
		}
	}

	async function handleDirectJoin(event: SubmitEvent) {
		event.preventDefault();
		directJoinError = '';

		const cleanName = normalizeDisplayName(directName);
		if (!cleanName) {
			directJoinError = 'Masukkan nama tampilanmu dulu ya.';
			nameInputRef?.focus();
			return;
		}

		if (authStore.status !== 'ready' || !authStore.userId) {
			await authStore.ensureSession();
		}
		const userId = authStore.userId;
		if (!userId) {
			directJoinError = mapRoomError('not_authenticated');
			return;
		}

		isJoining = true;
		try {
			try {
				window.localStorage.setItem(DISPLAY_NAME_STORAGE_KEY, cleanName);
			} catch {
				// Ignore storage failures.
			}

			const result = await joinRoom(displayCode, cleanName);
			if (!result.ok) {
				directJoinError = result.message;
				return;
			}

			await lobby.load(displayCode, userId);
		} finally {
			isJoining = false;
		}
	}

	function retryLoad() {
		if (authStore.userId && page.params.code) {
			void lobby.load(page.params.code, authStore.userId);
		} else {
			void authStore.retry();
		}
	}
</script>

<svelte:head>
	<title>Room {displayCode}: Couple Jigsaw</title>
</svelte:head>

<div class="min-h-dvh bg-bg text-ink">
	<header class="border-b border-line bg-surface">
		<div class="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
			<a
				href={resolve('/')}
				class="inline-flex min-h-11 items-center gap-2 rounded-md border border-border-control bg-surface px-3.5 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			>
				<ActionIcon name="arrow-left" />
				<span>Keluar</span>
			</a>

			<div class="flex items-center gap-2">
				<img src={logoSvg} alt="" width="28" height="28" class="size-7 shrink-0" />
				<span class="font-display text-base font-semibold text-ink sm:text-lg">Couple Jigsaw</span>
			</div>
		</div>
	</header>

	{#if lobby.status === 'ready' && lobby.channelStatus === 'reconnecting'}
		<div
			role="status"
			aria-live="polite"
			class="border-b border-line bg-accent-soft px-4 py-2 text-center text-sm font-semibold text-accent-hover"
		>
			Koneksi terputus. Menyambung ulang…
		</div>
	{/if}

	<main class="mx-auto max-w-3xl px-4 py-5 sm:px-6 sm:py-8">
		{#if authStore.status === 'loading' || lobby.status === 'loading'}
			<section
				aria-live="polite"
				class="rounded-lg border border-line bg-surface p-6 text-center shadow-rest"
			>
				<h1 class="font-display text-xl font-semibold text-ink">Menyiapkan room {displayCode}</h1>
				<p class="mt-2 text-base text-ink-muted">Memeriksa akses dan membuka jalur privat…</p>
			</section>
		{:else if lobby.status === 'error'}
			<section class="rounded-lg border border-line bg-surface p-6 shadow-rest">
				<h1 class="font-display text-xl font-semibold text-ink">Room tidak dapat dibuka</h1>
				<p role="alert" class="mt-2 text-base text-ink-muted">
					{lobby.errorMessage ?? 'Ada yang salah. Coba lagi sebentar lagi.'}
				</p>
				<div class="mt-5 flex flex-wrap gap-3">
					<button
						type="button"
						onclick={retryLoad}
						class="inline-flex min-h-11 items-center justify-center rounded-md bg-accent px-5 py-2 text-sm font-bold text-surface transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
					>
						Coba lagi
					</button>
					<a
						href={resolve('/')}
						class="inline-flex min-h-11 items-center justify-center rounded-md border border-border-control bg-surface px-5 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
					>
						Kembali ke lobby
					</a>
				</div>
			</section>
		{:else if lobby.status === 'needs-join'}
			<section
				class="mx-auto max-w-md rounded-lg border border-line bg-surface p-5 shadow-rest sm:p-6"
			>
				<h1 class="font-display text-xl font-semibold text-ink sm:text-2xl">
					Gabung ke room {displayCode}
				</h1>
				<p class="mt-2 text-base text-ink-muted">
					Masukkan nama tampilanmu untuk masuk ke room ini sebagai pemain kedua.
				</p>

				<form onsubmit={handleDirectJoin} class="mt-5" novalidate>
					<div class="flex items-baseline justify-between gap-3">
						<label for="direct-display-name" class="text-sm font-bold text-ink">
							Nama tampilan
						</label>
						<span class="text-xs font-semibold text-ink-muted tabular-nums">
							{normalizeDisplayName(directName).length}/{DISPLAY_NAME_MAX_LENGTH}
						</span>
					</div>
					<input
						bind:this={nameInputRef}
						id="direct-display-name"
						type="text"
						maxlength={DISPLAY_NAME_MAX_LENGTH}
						autocomplete="nickname"
						placeholder="Nama panggilanmu"
						bind:value={directName}
						oninput={() => {
							if (directJoinError) directJoinError = '';
						}}
						aria-invalid={Boolean(directJoinError)}
						aria-describedby={directJoinError ? 'direct-join-error' : undefined}
						class="mt-2 min-h-12 w-full rounded-md border-2 border-border-control bg-surface px-3.5 py-2 text-base font-medium text-ink transition-colors placeholder:text-ink-muted/80 hover:border-frame-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
					/>

					<button
						type="submit"
						disabled={isJoining}
						class="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-md bg-accent px-5 py-2.5 text-base font-bold text-surface transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:bg-frame-dark"
					>
						{isJoining ? 'Masuk ke room…' : 'Masuk dengan kode'}
					</button>

					{#if directJoinError}
						<p
							id="direct-join-error"
							role="alert"
							class="mt-3 rounded-sm bg-accent-soft px-3.5 py-2 text-sm font-semibold text-accent-hover"
						>
							{directJoinError}
						</p>
					{/if}
				</form>

				<div class="mt-5 border-t border-line pt-4">
					<a
						href={resolve('/')}
						class="inline-flex min-h-11 items-center text-sm font-semibold text-ink-muted underline underline-offset-4 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
					>
						Kembali ke lobby utama
					</a>
				</div>
			</section>
		{:else if lobby.room}
			<section
				aria-labelledby="room-code-heading"
				class="rounded-lg border border-line bg-surface p-5 text-center shadow-rest sm:p-8"
			>
				<h1 id="room-code-heading" class="text-sm font-bold text-ink-muted">Kode room berdua</h1>
				<p
					class="mt-2 font-display text-4xl font-bold tracking-[0.18em] text-ink select-all sm:text-5xl"
				>
					{lobby.room.code}
				</p>

				<div class="mt-5 flex flex-wrap items-center justify-center gap-3">
					<button
						type="button"
						onclick={copyRoomCode}
						class="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border-control bg-surface px-4 py-2 text-sm font-bold text-ink transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
					>
						<ActionIcon name={feedbackKind === 'copy' ? 'check' : 'copy'} />
						<span>{feedbackKind === 'copy' ? 'Tersalin' : 'Salin kode'}</span>
					</button>

					<button
						type="button"
						onclick={shareRoomInvite}
						class="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-accent px-5 py-2 text-sm font-bold text-surface transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
					>
						<ActionIcon name="share" />
						<span>Bagikan</span>
					</button>
				</div>

				<p class="mt-3 min-h-5 text-sm font-medium text-ink-muted" aria-live="polite">
					{#if feedbackMessage}
						{feedbackMessage}
					{:else if !isGuestKnown}
						Menunggu pasangan…
					{:else if isHostOnline && isGuestOnline}
						Kalian berdua sudah terhubung di room ini.
					{:else}
						Pasanganmu sedang tidak terhubung.
					{/if}
				</p>
			</section>

			<section aria-labelledby="players-heading" class="mt-6">
				<h2 id="players-heading" class="font-display text-lg font-semibold text-ink">
					Pemain di room
				</h2>

				<div class="mt-3 grid gap-3 sm:grid-cols-2 sm:gap-4">
					<div class="rounded-lg border border-line bg-surface p-4">
						<div class="flex items-start justify-between gap-3">
							<div class="flex min-w-0 items-center gap-3">
								<span
									class="inline-flex size-9 shrink-0 items-center justify-center rounded-sm bg-player-1 text-sm font-bold text-surface"
									aria-hidden="true"
								>
									1
								</span>
								<div class="min-w-0">
									<p class="truncate text-base font-bold text-ink">
										{hostMember?.displayName ?? 'Pembuat room'}
										{#if hostMember?.userId === authStore.userId}
											<span class="font-normal text-ink-muted"> (kamu)</span>
										{/if}
									</p>
									<p class="text-sm text-ink-muted">Pembuat room</p>
								</div>
							</div>
						</div>

						<div class="mt-3 flex items-center gap-2 text-sm font-bold">
							<span
								class={[
									'inline-block size-2.5 shrink-0 rounded-full',
									isHostOnline ? 'bg-sage' : 'bg-frame-dark'
								]}
								aria-hidden="true"
							></span>
							<span class={isHostOnline ? 'text-sage' : 'text-ink-muted'}>
								{isHostOnline ? 'Terhubung' : 'Sedang tidak terhubung'}
							</span>
						</div>
					</div>

					<div
						class={[
							'rounded-lg border p-4',
							isGuestKnown
								? 'border-line bg-surface'
								: 'border-dashed border-border-control bg-surface-muted/70'
						]}
					>
						{#if isGuestKnown}
							<div class="flex items-start justify-between gap-3">
								<div class="flex min-w-0 items-center gap-3">
									<span
										class="inline-flex size-9 shrink-0 items-center justify-center rounded-sm bg-player-2 text-sm font-bold text-surface"
										aria-hidden="true"
									>
										2
									</span>
									<div class="min-w-0">
										<p class="truncate text-base font-bold text-ink">
											{guestDisplayName}
											{#if guestMember?.userId === authStore.userId}
												<span class="font-normal text-ink-muted"> (kamu)</span>
											{/if}
										</p>
										<p class="text-sm text-ink-muted">Pasangan</p>
									</div>
								</div>
							</div>

							<div class="mt-3 flex items-center gap-2 text-sm font-bold">
								<span
									class={[
										'inline-block size-2.5 shrink-0 rounded-full',
										isGuestOnline ? 'bg-sage' : 'bg-frame-dark'
									]}
									aria-hidden="true"
								></span>
								<span class={isGuestOnline ? 'text-sage' : 'text-ink-muted'}>
									{isGuestOnline ? 'Terhubung' : 'Sedang tidak terhubung'}
								</span>
							</div>
						{:else}
							<div class="flex items-center gap-3">
								<span
									class="inline-flex size-9 shrink-0 items-center justify-center rounded-sm border border-border-control bg-surface text-sm font-bold text-ink-muted"
									aria-hidden="true"
								>
									2
								</span>
								<div>
									<p class="text-base font-bold text-ink">Menunggu pasangan…</p>
									<p class="text-sm text-ink-muted">
										Bagikan kode di atas supaya pasanganmu bisa masuk.
									</p>
								</div>
							</div>
						{/if}
					</div>
				</div>

				{#if isGuestKnown && isGuestOnline && isHostOnline}
					<div class="mt-5 rounded-lg border border-line bg-surface-muted p-4 text-sm text-ink">
						<p class="font-bold">Kedua pemain sudah terhubung di ruang ini.</p>
						<p class="mt-1 text-ink-muted">
							Pemilihan level dan papan puzzle akan hadir pada tahap pengerjaan berikutnya.
						</p>
					</div>
				{/if}
			</section>
		{/if}
	</main>
</div>
