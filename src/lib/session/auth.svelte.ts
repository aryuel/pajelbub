import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { supabase } from '#lib/supabase.ts';

export type AuthStatus = 'loading' | 'ready' | 'error';

export type AuthClient = {
	getSession: () => Promise<{ data: { session: Session | null }; error: Error | null }>;
	signInAnonymously: () => Promise<{ data: { session: Session | null }; error: Error | null }>;
	onAuthStateChange: (callback: (event: AuthChangeEvent, session: Session | null) => void) => {
		data: { subscription: { unsubscribe: () => void } };
	};
};

export function createAuthStore(client: AuthClient) {
	let status = $state<AuthStatus>('loading');
	let userId = $state<string | null>(null);
	let errorMessage = $state<string | null>(null);
	let inFlight: Promise<void> | null = null;

	function applySession(session: Session | null) {
		userId = session?.user?.id ?? null;
		if (userId) {
			status = 'ready';
			errorMessage = null;
		}
	}

	async function runEnsureSession() {
		status = userId ? 'ready' : 'loading';
		errorMessage = null;

		try {
			const { data: sessionData, error: sessionError } = await client.getSession();
			if (sessionError) {
				throw sessionError;
			}
			if (sessionData.session?.user) {
				applySession(sessionData.session);
				return;
			}

			const { data: signInData, error: signInError } = await client.signInAnonymously();
			if (signInError) {
				throw signInError;
			}
			if (!signInData.session?.user) {
				throw new Error('Sesi anonim tidak tersedia setelah masuk.');
			}
			applySession(signInData.session);
		} catch (err) {
			console.error('Anonymous auth failed:', err);
			userId = null;
			status = 'error';
			errorMessage = 'Gagal menyiapkan sesi bermain. Periksa koneksi lalu coba lagi.';
		}
	}

	function ensureSession(): Promise<void> {
		if (inFlight) {
			return inFlight;
		}
		inFlight = runEnsureSession().finally(() => {
			inFlight = null;
		});
		return inFlight;
	}

	function start(): () => void {
		const {
			data: { subscription }
		} = client.onAuthStateChange((_event, session) => {
			if (session?.user) {
				applySession(session);
			} else if (status === 'ready') {
				userId = null;
			}
		});

		void ensureSession();

		return () => {
			subscription.unsubscribe();
		};
	}

	return {
		get status() {
			return status;
		},
		get userId() {
			return userId;
		},
		get errorMessage() {
			return errorMessage;
		},
		ensureSession,
		retry: ensureSession,
		start
	};
}

export const authStore = createAuthStore(supabase.auth);
