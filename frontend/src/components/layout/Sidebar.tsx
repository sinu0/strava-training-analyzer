import SpeedOutlinedIcon from '@mui/icons-material/SpeedOutlined';
import { Box, Stack, Tooltip, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useNavigate, useLocation } from 'react-router-dom';

import { useI18n, type TranslationKey } from '@/i18n';
import { PRIMARY_NAVIGATION, SECONDARY_NAVIGATION, type AppNavigationItem } from '@/navigation/appNavigation';
import BrandMark from '@/ui/BrandMark';
import IconRail from '@/ui/IconRail';
import NavDrawer from '@/ui/NavDrawer';
import StatusDot from '@/ui/StatusDot';

interface SidebarProps {
  width: number;
  open: boolean;
  onNavigateComplete?: () => void;
}

interface NavGroup {
  labelKey: TranslationKey;
  items: AppNavigationItem[];
}

const HERO_ITEM = PRIMARY_NAVIGATION[0]!;

const NAV_GROUPS: NavGroup[] = [
  {
    labelKey: 'nav.mainGroup',
    items: PRIMARY_NAVIGATION.slice(1),
  },
  {
    labelKey: 'nav.more',
    items: SECONDARY_NAVIGATION,
  },
];

function PrivacyDot() {
  const { t } = useI18n();
  return (
    <Tooltip title={t('sidebar.privacy')} placement="right">
      <StatusDot label={t('sidebar.privacy')} />
    </Tooltip>
  );
}

/**
 * Desktop: the `@/ui` IconRail (labels as tooltips, the current section as an orange tile).
 * Below `md`: a temporary drawer with labelled groups, opened from the TopBar menu button.
 */
export default function Sidebar({
  width,
  open,
  onNavigateComplete,
}: SidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const { t } = useI18n();

  const isSelected = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  const navigateTo = (path: string) => {
    navigate(path);
    onNavigateComplete?.();
  };

  if (!isMobile) {
    const groups = [PRIMARY_NAVIGATION, SECONDARY_NAVIGATION].map((items) =>
      items.map((item) => ({ key: item.key, label: t(`nav.${item.key}.label`), to: item.path, icon: item.icon })),
    );
    return (
      <Box
        sx={{
          position: 'sticky',
          top: 0,
          height: '100vh',
          flexShrink: 0,
          overflowY: 'auto',
        }}
      >
        <IconRail
          bordered
          ariaLabel={t('nav.mobileAriaLabel')}
          groups={groups}
          header={<Box sx={{ mb: 1 }}><BrandMark size={40} icon={<SpeedOutlinedIcon />} /></Box>}
          footer={<Box sx={{ pb: 1 }}><PrivacyDot /></Box>}
        />
      </Box>
    );
  }

  const toItem = (item: AppNavigationItem) => ({
    key: item.path,
    label: t(`nav.${item.key}.label`),
    icon: item.icon,
    selected: isSelected(item.path),
    onClick: () => navigateTo(item.path),
  });

  return (
    <NavDrawer
      open={open}
      onClose={onNavigateComplete}
      width={width}
      ariaLabel={t('nav.mobileAriaLabel')}
      brand={<BrandMark icon={<SpeedOutlinedIcon />} />}
      title="TRAINING LAB"
      subtitle={t('sidebar.tagline')}
      groups={[
        { key: 'hero', items: [toItem(HERO_ITEM)] },
        ...NAV_GROUPS.map((group) => ({ key: group.labelKey, label: t(group.labelKey), items: group.items.map(toItem) })),
      ]}
      footer={(
        <Stack direction="row" spacing={0.8} sx={{ alignItems: 'center' }}>
          <StatusDot size={7} />
          <Typography variant="caption" color="text.secondary">{t('sidebar.privacy')}</Typography>
        </Stack>
      )}
    />
  );
}
