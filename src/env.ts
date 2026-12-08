import { defineEnvVars } from '@sveltejs/kit/env';

function requireEnv(name: string): (value: string | undefined) => string {
	return (value) => {
		if (!value) {
			throw new Error(`${name} is required`);
		}
		return value;
	};
}

export const variables = defineEnvVars({
	PUBLIC_SUPABASE_URL: {
		public: true,
		schema: requireEnv('PUBLIC_SUPABASE_URL')
	},
	PUBLIC_SUPABASE_PUBLISHABLE_KEY: {
		public: true,
		schema: requireEnv('PUBLIC_SUPABASE_PUBLISHABLE_KEY')
	}
});
