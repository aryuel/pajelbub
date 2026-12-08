import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { createAuthStore, type AuthClient } from '#lib/session/auth.svelte.ts';

function fakeSession(userId: string): Session {
	return {
		access_token: 'token',
		refresh_token: 'refresh',
		expires_in: 3600,
		token_type: 'bearer',
		user: {
			id: userId,
			aud: 'authenticated',
			role: 'authenticated',
			app_metadata: {},
			user_metadata: {},
			created_at: '2026-01-01T00:00:00Z'
		}
	};
}

function createMockAuthClient(overrides: Partial<AuthClient> = {}) {
	let listener: ((event: AuthChangeEvent, session: Session | null) => void) | null = null;
	const unsubscribe = vi.fn();

	const client: AuthClient = {
		getSession: vi.fn(() => Promise.resolve({ data: { session: null }, error: null })),
		signInAnonymously: vi.fn(() =>
			Promise.resolve({
				data: { session: fakeSession('anon-user-1') },
				error: null
			})
		),
		onAuthStateChange: vi.fn((cb: (event: AuthChangeEvent, session: Session | null) => void) => {
			listener = cb;
			return { data: { subscription: { unsubscribe } } };
		}),
		...overrides
	};

	return {
		client,
		unsubscribe,
		emit: (event: AuthChangeEvent, session: Session | null) => {
			listener?.(event, session);
		}
	};
}

describe('authStore', () => {
	it('reuses an existing persisted session without signing in again', async () => {
		const { client } = createMockAuthClient({
			getSession: vi.fn(() =>
				Promise.resolve({
					data: { session: fakeSession('persisted-uid') },
					error: null
				})
			)
		});
		const store = createAuthStore(client);

		await store.ensureSession();

		expect(store.status).toBe('ready');
		expect(store.userId).toBe('persisted-uid');
		expect(store.errorMessage).toBeNull();
		expect(client.signInAnonymously).not.toHaveBeenCalled();
	});

	it('signs in anonymously when no session exists', async () => {
		const { client } = createMockAuthClient();
		const store = createAuthStore(client);

		await store.ensureSession();

		expect(client.signInAnonymously).toHaveBeenCalledTimes(1);
		expect(store.status).toBe('ready');
		expect(store.userId).toBe('anon-user-1');
	});

	it('exposes an error state and allows retrying when anonymous sign-in fails', async () => {
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
		const signInMock = vi
			.fn<AuthClient['signInAnonymously']>()
			.mockResolvedValueOnce({ data: { session: null }, error: new Error('disabled') })
			.mockResolvedValueOnce({
				data: { session: fakeSession('recovered-uid') },
				error: null
			});
		const { client } = createMockAuthClient({ signInAnonymously: signInMock });
		const store = createAuthStore(client);

		await store.ensureSession();
		expect(store.status).toBe('error');
		expect(store.userId).toBeNull();
		expect(store.errorMessage).toBeTruthy();

		await store.retry();
		expect(store.status).toBe('ready');
		expect(store.userId).toBe('recovered-uid');
		expect(store.errorMessage).toBeNull();

		errorSpy.mockRestore();
	});

	it('subscribes to auth state changes and cleans up on stop', async () => {
		const { client, unsubscribe, emit } = createMockAuthClient();
		const store = createAuthStore(client);

		const stop = store.start();
		await vi.waitFor(() => expect(store.userId).toBe('anon-user-1'));

		emit('SIGNED_IN', fakeSession('updated-uid'));
		expect(store.userId).toBe('updated-uid');

		stop();
		expect(unsubscribe).toHaveBeenCalledTimes(1);
	});
});
