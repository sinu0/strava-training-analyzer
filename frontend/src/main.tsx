import CssBaseline from '@mui/material/CssBaseline';
import '@/theme/fonts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import App from '@/App';
import ErrorBoundary from '@/components/common/ErrorBoundary';
import { STALE_STANDARD } from '@/constants/queryConfig';
import { AppUiProvider } from '@/context/AppUiContext';
import { ThemeModeProvider } from '@/context/ThemeModeContext';
import { I18nProvider } from '@/i18n';
import '@/styles/animations.css';
import { registerPwa } from '@/pwa/registerPwa';
import { reloadStaleTab } from '@/pwa/staleTab';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: STALE_STANDARD,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// the backend writes some texts itself: ask again in the new language
const refetchTexts = () => void queryClient.invalidateQueries();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <I18nProvider onLanguageChange={refetchTexts}>
        <ThemeModeProvider>
          <AppUiProvider>
            <CssBaseline />
            <BrowserRouter>
              <ErrorBoundary>
                <App />
              </ErrorBoundary>
            </BrowserRouter>
          </AppUiProvider>
        </ThemeModeProvider>
      </I18nProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);

window.addEventListener('vite:preloadError', () => void reloadStaleTab());

window.addEventListener('load', () => {
  void registerPwa();
});
