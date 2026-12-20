import PersonOutlineIcon from '@mui/icons-material/PersonOutlineOutlined';
import { useLocation, useNavigate } from 'react-router-dom';

import { useUiPreferences } from '@/hooks/useUiPreferences';
import { useI18n } from '@/i18n';
import { PRIMARY_NAVIGATION_BY_PATH } from '@/navigation/appNavigation';
import BottomTabBar from '@/ui/BottomTabBar';
import { DEFAULT_UI_PREFERENCES } from '@/utils/uiPreferences';

interface MobileNavigationItem {
  label: string;
  path: string;
  icon: React.ReactElement;
}

function resolveCurrentValue(pathname: string, items: MobileNavigationItem[]) {
  const matched = items.find((item) =>
    item.path === '/' ? pathname === '/' : pathname.startsWith(item.path),
  );

  return matched?.path ?? '/more';
}

/**
 * Phone tab bar: four saved shortcuts plus "Profil", which opens the `/more` hub
 * (profile, health, data, settings and the shortcut picker).
 */
export default function MobileBottomNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const preferences = useUiPreferences();
  const { t } = useI18n();
  const savedPaths = preferences.data?.mobileNavigation ?? DEFAULT_UI_PREFERENCES.mobileNavigation;
  const shortcuts = savedPaths
    .map((path) => PRIMARY_NAVIGATION_BY_PATH.get(path))
    .filter((item) => item != null);
  const primaryItems = shortcuts.length === 4
    ? shortcuts
    : DEFAULT_UI_PREFERENCES.mobileNavigation.map((path) => PRIMARY_NAVIGATION_BY_PATH.get(path)!);
  const navigationItems: MobileNavigationItem[] = [
    ...primaryItems.map((item) => ({ label: t(`nav.${item.key}.label`), path: item.path, icon: item.icon })),
    { label: t('nav.profile.label'), path: '/more', icon: <PersonOutlineIcon /> },
  ];

  return (
    <BottomTabBar
      ariaLabel={t('nav.mobileAriaLabel')}
      value={resolveCurrentValue(location.pathname, navigationItems)}
      onChange={(nextValue) => navigate(nextValue)}
      items={navigationItems.map((item) => ({ value: item.path, label: item.label, icon: item.icon }))}
    />
  );
}
