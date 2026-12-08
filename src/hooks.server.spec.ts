import { describe, expect, it } from 'vitest';
import { handle } from './hooks.server.ts';

function createMockEvent() {
	return {} as Parameters<typeof handle>[0]['event'];
}

describe('hooks.server security headers', () => {
	it('sets standard security headers and fallback CSP when missing', async () => {
		const response = await handle({
			event: createMockEvent(),
			resolve: async () => Promise.resolve(new Response('ok'))
		});

		expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
		expect(response.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
		expect(response.headers.get('X-Frame-Options')).toBe('DENY');

		const csp = response.headers.get('Content-Security-Policy') ?? '';
		expect(csp).toContain("frame-ancestors 'none'");
		expect(csp).toContain('https://*.supabase.co');
		expect(csp).toContain('wss://*.supabase.co');
	});

	it('preserves SvelteKit nonce-augmented CSP when already set on SSR responses', async () => {
		const svelteKitCsp = "default-src 'self'; script-src 'self' 'nonce-abc123'";
		const response = await handle({
			event: createMockEvent(),
			resolve: async () =>
				Promise.resolve(
					new Response('ok', {
						headers: { 'Content-Security-Policy': svelteKitCsp }
					})
				)
		});

		expect(response.headers.get('Content-Security-Policy')).toBe(svelteKitCsp);
		expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
	});
});
