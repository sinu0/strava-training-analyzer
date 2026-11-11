import { CssBaseline } from '@mui/material';
import type { Decorator, Preview } from '@storybook/react-vite';
import { useEffect, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { MINIMAL_VIEWPORTS } from 'storybook/viewport';

import { AppUiProvider } from '@/context/AppUiContext';
import { ThemeModeProvider, useColorMode } from '@/context/ThemeModeContext';
import { I18nProvider, useI18n, type Language } from '@/i18n';
import { apiResponds } from '@/storybook/api';
import { withMockup } from '@/storybook/reference/withMockup';
import { SeededQueries } from '@/storybook/SeededQueries';
import type { AppColorMode } from '@/theme/theme';
import type { QueryKey } from '@tanstack/react-query';

import '@/styles/animations.css';
import '@/theme/fonts';

/** Keeps the app providers in step with the toolbar (theme, language). */
function Sync({ mode, language, children }: { mode: AppColorMode; language: Language; children: ReactNode }) {
  const theme = useColorMode();
  const i18n = useI18n();
  useEffect(() => { if (theme.mode !== mode) theme.setMode(mode); }, [mode, theme]);
  useEffect(() => { if (i18n.language !== language) i18n.setLanguage(language); }, [language, i18n]);
  return children;
}

// The same provider stack as main.tsx, so a story renders exactly like the app.
const withApp: Decorator = (Story, context) => {
  const queryData = (context.parameters.queryData ?? []) as Array<[QueryKey, unknown]>;
  const route = (context.parameters.route ?? '/') as string;
  return (
    <SeededQueries key={context.id} data={queryData}>
      <I18nProvider>
        <ThemeModeProvider>
          <Sync mode={context.globals.theme as AppColorMode} language={context.globals.language as Language}>
            <AppUiProvider>
              <CssBaseline />
              <MemoryRouter initialEntries={[route]}>
                <Story />
              </MemoryRouter>
            </AppUiProvider>
          </Sync>
        </ThemeModeProvider>
      </I18nProvider>
    </SeededQueries>
  );
};

const preview: Preview = {
  // withApp is listed last so it wraps the compare frame too
  decorators: [withMockup, withApp],
  // no backend in Storybook: unseeded requests stay loading; a story opts into errors with apiResponds('error')
  beforeEach: apiResponds('pending'),
  globalTypes: {
    theme: {
      description: 'Colour mode',
      toolbar: { icon: 'mirror', items: [{ value: 'light', title: 'Light' }, { value: 'dark', title: 'Dark' }], dynamicTitle: true },
    },
    language: {
      description: 'UI language',
      toolbar: { icon: 'globe', items: [{ value: 'pl', title: 'Polski' }, { value: 'en', title: 'English' }], dynamicTitle: true },
    },
    compare: {
      description: 'Compare with the mockup crop (parameters.mockup)',
      toolbar: {
        icon: 'contrast',
        items: [{ value: 'off', title: 'Compare: off' }, { value: 'side', title: 'Side by side' }, { value: 'overlay', title: 'Overlay' }],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'dark', language: 'pl', compare: 'off' },
  parameters: {
    layout: 'padded',
    controls: { expanded: true, matchers: { color: /(background|color)$/i } },
    a11y: { test: 'error' },
    // `mockup`: one mockup px = one CSS px (the sheets and screen mockups are 1585/1586×992)
    viewport: { options: { ...MINIMAL_VIEWPORTS, mockup: { name: 'Mockup 1586×992', styles: { width: '1586px', height: '992px' }, type: 'desktop' } } },
  },
  tags: ['autodocs'],
};

export default preview;
