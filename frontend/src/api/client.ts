import axios, { type InternalAxiosRequestConfig } from 'axios';

import { emitNotification } from '@/hooks/useNotification';
import { defineMessages, getSelectedLanguage } from '@/i18n';
import { getApiErrorMessage, isRetryableApiError } from '@/utils/errorHandling';

declare module 'axios' {
  interface AxiosRequestConfig {
    skipErrorNotification?: boolean;
    /** A read started by a button: no screen data is missing, so only the toast can tell that it failed. */
    notifyWhenUnreachable?: boolean;
  }
}

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retryCount?: number;
}

const { t } = defineMessages({
  pl: { apiError: 'Serwer nie odpowiada albo zgłosił błąd. Spróbuj ponownie za chwilę.' },
  en: { apiError: 'The server is not responding or reported an error. Try again in a moment.' },
});

const apiClient = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  config.headers.set('Accept-Language', getSelectedLanguage());
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const requestConfig = error.config as RetryableRequestConfig | undefined;
    const method = requestConfig?.method?.toLowerCase();
    const retryCount = requestConfig?._retryCount ?? 0;
    const canRetry = method === 'get' && retryCount < 1 && isRetryableApiError(error);

    if (requestConfig && canRetry) {
      requestConfig._retryCount = retryCount + 1;
      return apiClient(requestConfig);
    }

    // reads that never got an answer are reported by LoadFailureNotice above the screen, for as long as it lasts;
    // the screen itself says that an item does not exist
    const noticed = method === 'get' && !requestConfig?.notifyWhenUnreachable && (isRetryableApiError(error) || error.response?.status === 404);
    if (!requestConfig?.skipErrorNotification && !noticed && !axios.isCancel(error)) {
      emitNotification(
        getApiErrorMessage(error, t('apiError')),
        'error',
      );
    }

    return Promise.reject(error);
  },
);

export default apiClient;
