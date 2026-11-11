import PersonOutlineIcon from '@mui/icons-material/PersonOutlineOutlined';
import { BottomNavigation, BottomNavigationAction, Box } from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';

import { useUiPreferences } from '@/hooks/useUiPreferences';
import { useI18n } from '@/i18n';
import { PRIMARY_NAVIGATION_BY_PATH } from '@/navigation/appNavigation';
import { getAppThemeTokens } from '@/theme/theme';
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
    <Box
      component="nav"
      aria-label={t('nav.mobileAriaLabel')}
      sx={(theme) => {
        const tokens = getAppThemeTokens(theme);
        return {
          display: { xs: 'block', md: 'none' },
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          pb: 'env(safe-area-inset-bottom)',
          zIndex: theme.zIndex.appBar,
          border: `1px solid ${tokens.surfaceBorder}`,
          borderBottom: 'none',
          borderTopLeftRadius: tokens.radius.card,
          borderTopRightRadius: tokens.radius.card,
          boxShadow: tokens.cardShadow,
          bgcolor: theme.palette.background.paper,
        };
      }}
    >
      <BottomNavigation
        showLabels
        value={resolveCurrentValue(location.pathname, navigationItems)}
        onChange={(_, nextValue) => navigate(nextValue)}
        sx={(theme) => {
          const tokens = getAppThemeTokens(theme);
          return {
            height: 68,
            bgcolor: 'transparent',
            '& .MuiBottomNavigationAction-root': {
              minWidth: 0,
              maxWidth: 'none',
              color: 'text.secondary',
              px: 0.5,
              gap: 0.5,
            },
            '& .MuiSvgIcon-root': { fontSize: tokens.icon.lg },
            '& .MuiBottomNavigationAction-label, & .MuiBottomNavigationAction-label.Mui-selected': {
              fontSize: '0.75rem',
              fontWeight: tokens.type.weight.medium,
            },
            '& .Mui-selected, & .Mui-selected .MuiBottomNavigationAction-label': {
              color: tokens.action.primaryInk,
              fontWeight: tokens.type.weight.label,
            },
          };
        }}
      >
        {navigationItems.map((item) => (
          <BottomNavigationAction
            key={item.path}
            value={item.path}
            label={item.label}
            icon={item.icon}
          />
        ))}
      </BottomNavigation>
    </Box>
  );
}
