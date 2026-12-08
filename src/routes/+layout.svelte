<script lang="ts">
	import '@fontsource-variable/fraunces';
	import '@fontsource-variable/nunito';
	import '../app.css';
	import { onMount } from 'svelte';
	import favicon from '#lib/assets/favicon.svg';
	import { authStore } from '#lib/session/auth.svelte.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	onMount(() => {
		return authStore.start();
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{#if authStore.status === 'error'}
	<div role="alert" class="border-b border-line bg-accent-soft px-4 py-3 text-sm text-ink">
		<div class="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-3">
			<p class="font-medium">{authStore.errorMessage}</p>
			<button
				type="button"
				onclick={() => void authStore.retry()}
				class="min-h-11 rounded-md bg-accent px-4 py-2 text-sm font-bold text-surface transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			>
				Coba lagi
			</button>
		</div>
	</div>
{/if}

{@render children()}
