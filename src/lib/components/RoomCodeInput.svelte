<script lang="ts">
	import { ROOM_CODE_LENGTH } from '#lib/game/config.ts';
	import {
		extractRoomCodeFromPaste,
		hasAmbiguousRoomCodeChars,
		sanitizeRoomCodeInput,
		splitCodeToSlots
	} from '#lib/session/lobby-helpers.ts';

	let {
		value = $bindable(''),
		disabled = false,
		idPrefix = 'room-code',
		describedBy
	}: {
		value?: string;
		disabled?: boolean;
		idPrefix?: string;
		describedBy?: string;
	} = $props();

	let inputRefs = $state<Array<HTMLInputElement | null>>([]);
	let ambiguousHint = $state('');

	const slots = $derived(splitCodeToSlots(value));

	function setSlotChars(
		startIndex: number,
		chars: string
	): { nextCode: string; nextFocus: number } {
		const next = [...slots];
		let cursor = startIndex;
		for (const ch of chars) {
			if (cursor >= ROOM_CODE_LENGTH) {
				break;
			}
			next[cursor] = ch;
			cursor += 1;
		}
		const nextCode = next.join('');
		value = nextCode;
		return {
			nextCode,
			nextFocus: Math.min(ROOM_CODE_LENGTH - 1, Math.min(cursor, nextCode.length))
		};
	}

	function handleInput(index: number, event: Event & { currentTarget: HTMLInputElement }) {
		const raw = event.currentTarget.value;
		if (hasAmbiguousRoomCodeChars(raw)) {
			ambiguousHint = 'Karakter 0, O, 1, dan I tidak dipakai di kode room.';
		} else {
			ambiguousHint = '';
		}

		if (raw === '') {
			const next = [...slots];
			next[index] = '';
			value = next.join('');
			return;
		}

		const clean = sanitizeRoomCodeInput(raw);
		if (!clean) {
			event.currentTarget.value = slots[index] ?? '';
			return;
		}

		const { nextCode, nextFocus } = setSlotChars(index, clean);
		event.currentTarget.value = nextCode[index] ?? '';
		if (nextFocus !== index || index < ROOM_CODE_LENGTH - 1) {
			inputRefs[nextFocus]?.focus();
		}
	}

	function handleKeydown(
		index: number,
		event: KeyboardEvent & { currentTarget: HTMLInputElement }
	) {
		if (event.key === 'Backspace') {
			event.preventDefault();
			ambiguousHint = '';
			const next = [...slots];
			if (next[index]) {
				next[index] = '';
				value = next.join('');
				return;
			}
			if (index > 0) {
				next[index - 1] = '';
				value = next.join('');
				inputRefs[index - 1]?.focus();
			}
			return;
		}

		if (event.key === 'ArrowLeft' && index > 0) {
			event.preventDefault();
			inputRefs[index - 1]?.focus();
			return;
		}

		if (event.key === 'ArrowRight' && index < ROOM_CODE_LENGTH - 1) {
			event.preventDefault();
			inputRefs[index + 1]?.focus();
		}
	}

	function handlePaste(index: number, event: ClipboardEvent) {
		const pasted = event.clipboardData?.getData('text') ?? '';
		if (!pasted) {
			return;
		}
		event.preventDefault();

		const clean = extractRoomCodeFromPaste(pasted);
		if (!clean) {
			ambiguousHint = 'Kode tidak dikenali. Periksa huruf dan angka (tanpa 0, O, 1, I).';
			return;
		}

		ambiguousHint = '';
		const startAt = clean.length >= ROOM_CODE_LENGTH ? 0 : index;
		const { nextFocus } = setSlotChars(startAt, clean);
		inputRefs[nextFocus]?.focus();
	}
</script>

<fieldset class="min-w-0 border-0 p-0">
	<legend class="block text-sm font-bold text-ink">Kode room (6 karakter)</legend>
	<div
		class="mt-2 grid grid-cols-6 gap-1.5 sm:gap-2"
		aria-describedby={describedBy}
		role="group"
		aria-label="Masukkan 6 karakter kode room"
	>
		{#each slots as char, index (index)}
			<input
				bind:this={inputRefs[index]}
				id={`${idPrefix}-${index}`}
				type="text"
				inputmode="text"
				autocapitalize="characters"
				autocomplete="off"
				spellcheck={false}
				{disabled}
				value={char}
				oninput={(event) => handleInput(index, event)}
				onkeydown={(event) => handleKeydown(index, event)}
				onpaste={(event) => handlePaste(index, event)}
				onfocus={(event) => event.currentTarget.select()}
				aria-label={`Karakter ${index + 1} dari ${ROOM_CODE_LENGTH}`}
				class={[
					'min-h-12 w-full min-w-0 rounded-sm border-2 text-center font-display text-lg font-semibold uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:bg-surface-muted disabled:text-ink-muted sm:min-h-13 sm:text-xl',
					char
						? 'border-accent bg-accent-soft/50 text-ink'
						: 'border-border-control bg-surface text-ink hover:border-frame-dark'
				]}
			/>
		{/each}
	</div>

	<p class="mt-2 text-sm text-ink-muted" aria-live="polite">
		{#if ambiguousHint}
			<span class="font-semibold text-accent-hover">{ambiguousHint}</span>
		{:else}
			Huruf otomatis besar, tanpa 0, O, 1, dan I. Bisa langsung tempel kode atau tautan.
		{/if}
	</p>
</fieldset>
