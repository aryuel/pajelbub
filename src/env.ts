import { defineEnvVars } from '@sveltejs/kit/env';
import * as v from 'valibot';

export const variables = defineEnvVars({
	PUBLIC_SUPABASE_URL: {
		public: true,
		schema: v.pipe(
			v.string('PUBLIC_SUPABASE_URL is required'),
			v.url('PUBLIC_SUPABASE_URL must be a valid URL')
		)
	},
	PUBLIC_SUPABASE_PUBLISHABLE_KEY: {
		public: true,
		schema: v.pipe(
			v.string('PUBLIC_SUPABASE_PUBLISHABLE_KEY is required'),
			v.nonEmpty('PUBLIC_SUPABASE_PUBLISHABLE_KEY is required')
		)
	}
});
