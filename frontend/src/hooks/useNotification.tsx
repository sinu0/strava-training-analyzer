import { emitNotification, useAppUi, type NotificationSeverity } from '@/context/AppUiContext';

export { emitNotification, type NotificationSeverity };

export function useNotification() {
  const {
    notify,
    notifySuccess,
    notifyError,
    notifyWarning,
    notifyInfo,
  } = useAppUi();

  return {
    notify,
    notifySuccess,
    notifyError,
    notifyWarning,
    notifyInfo,
  };
}
