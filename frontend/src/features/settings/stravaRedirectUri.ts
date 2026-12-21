import type { StravaConfig } from '@/types/admin';

/** The callback URL saved in the app ('' when it falls back to the environment). */
export const storedRedirectUri = (config?: StravaConfig): string => (config?.redirectUriSource === 'db' ? config.redirectUri : '');
