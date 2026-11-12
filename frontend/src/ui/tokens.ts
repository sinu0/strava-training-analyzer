import { useTheme, type Theme } from '@mui/material/styles';

import { getAppThemeTokens, type AppThemeTokens } from '@/theme/theme';

/** Semantic colour roles shared by every `@/ui` component. */
export type Tone = 'neutral' | 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info';

export function useTokens(): AppThemeTokens {
  return getAppThemeTokens(useTheme());
}

/** Resolves a tone to the active mode's colour; `neutral` falls back to secondary text. */
export function toneColor(theme: Theme, tone: Tone = 'neutral'): string {
  if (tone === 'neutral') return theme.palette.text.secondary;
  return theme.palette[tone].main;
}

/** Fill (bars, dots, borders, icons) and ink (text) of a tone; `neutral` → quiet grey fill, primary text. */
export function toneSwatch(theme: Theme, tone: Tone = 'neutral'): { fill: string; ink: string } {
  const tokens = getAppThemeTokens(theme);
  if (tone === 'neutral') return { fill: theme.palette.text.secondary, ink: theme.palette.text.primary };
  if (tone === 'primary') return { fill: tokens.action.primary, ink: tokens.action.primaryInk };
  if (tone === 'secondary') return { fill: theme.palette.secondary.main, ink: theme.palette.secondary.main };
  return tokens.tone[tone];
}
