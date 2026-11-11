import SpeedOutlinedIcon from '@mui/icons-material/SpeedOutlined';
import {
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  Box,
  Stack,
  Tooltip,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useNavigate, useLocation } from 'react-router-dom';

import { useI18n, type TranslationKey } from '@/i18n';
import { PRIMARY_NAVIGATION, SECONDARY_NAVIGATION, type AppNavigationItem } from '@/navigation/appNavigation';
import { getAppThemeTokens } from '@/theme/theme';
import BrandMark from '@/ui/BrandMark';
import IconRail from '@/ui/IconRail';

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

function NavButton({ item, selected, onClick }: { item: AppNavigationItem; selected: boolean; onClick: () => void }) {
  const { t } = useI18n();
  return (
    <ListItemButton
      selected={selected}
      onClick={onClick}
      sx={{
        mx: 1.25,
        borderRadius: 999,
        mb: 0.35,
        py: 0.95,
        '&:hover': { bgcolor: (theme) => getAppThemeTokens(theme).hoverOverlay },
        '&.Mui-selected': {
          bgcolor: (theme) => alpha(getAppThemeTokens(theme).chart.primary, 0.1),
          '&:hover': { bgcolor: (theme) => alpha(getAppThemeTokens(theme).chart.primary, 0.16) },
        },
      }}
    >
      <ListItemIcon sx={{ minWidth: 34, color: selected ? 'primary.main' : 'text.secondary' }}>
        {item.icon}
      </ListItemIcon>
      <ListItemText
        primary={t(`nav.${item.key}.label`)}
        slotProps={{
          primary: {
            sx: {
              fontSize: '0.88rem',
              fontWeight: selected ? 650 : 500,
              color: selected ? 'text.primary' : 'text.secondary',
            },
          }
        }}
      />
    </ListItemButton>
  );
}

function GroupLabel({ label }: { label: string }) {
  return (
    <Typography
      variant="caption"
      sx={{
        display: 'block',
        px: 2.75,
        pt: 2.25,
        pb: 0.5,
        fontSize: '0.68rem',
        fontWeight: 650,
        color: 'text.secondary',
        textTransform: 'uppercase',
        letterSpacing: '0.08em',
      }}
    >
      {label}
    </Typography>
  );
}

function PrivacyDot() {
  const { t } = useI18n();
  return (
    <Tooltip title={t('sidebar.privacy')} placement="right">
      <Box
        role="img"
        aria-label={t('sidebar.privacy')}
        sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'success.main', boxShadow: (theme) => getAppThemeTokens(theme).glow.success }}
      />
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
          borderRight: '1px solid',
          borderColor: (theme) => getAppThemeTokens(theme).surfaceBorder,
        }}
      >
        <IconRail
          ariaLabel={t('nav.mobileAriaLabel')}
          groups={groups}
          header={<Box sx={{ mb: 1 }}><BrandMark size={40} icon={<SpeedOutlinedIcon />} /></Box>}
          footer={<Box sx={{ pb: 1 }}><PrivacyDot /></Box>}
        />
      </Box>
    );
  }

  return (
    <Drawer
      variant="temporary"
      open={open}
      onClose={onNavigateComplete}
      ModalProps={{ keepMounted: true }}
      slotProps={{ paper: { 'aria-label': t('nav.mobileAriaLabel') } }}
      sx={{
        '& .MuiDrawer-paper': {
          width,
          boxSizing: 'border-box',
          borderRight: '1px solid',
          borderColor: (t) => getAppThemeTokens(t).surfaceBorder,
          bgcolor: (t) => t.palette.background.paper,
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          '& > *': {
            position: 'relative',
            zIndex: 1,
          },
        },
      }}
    >
      {/* Header */}
      <Toolbar sx={{ gap: 1.25, px: 2.25, minHeight: 78 }}>
        <BrandMark icon={<SpeedOutlinedIcon />} />
        <Box sx={{ minWidth: 0 }}>
          <Typography
            noWrap
            sx={{
              color: "text.primary",
              fontWeight: 700,
              fontSize: '0.92rem',
              letterSpacing: '0.05em'
            }}>
            TRAINING LAB
          </Typography>
          <Typography
            variant="caption"
            noWrap
            sx={{
              color: "text.secondary",
              fontSize: '0.68rem'
            }}>
            {t('sidebar.tagline')}
          </Typography>
        </Box>
      </Toolbar>

      {/* Primary daily decision */}
      <List component="div" sx={{ px: 0 }}>
        <NavButton
          item={HERO_ITEM}
          selected={isSelected(HERO_ITEM.path)}
          onClick={() => navigateTo(HERO_ITEM.path)}
        />
      </List>

      {/* Grouped navigation */}
      <Box sx={{ flex: 1, overflow: 'auto' }}>
        {NAV_GROUPS.map((group) => (
          <Box key={group.labelKey}>
            <GroupLabel label={t(group.labelKey)} />
            <List component="div" disablePadding>
              {group.items.map((item) => (
                <NavButton
                  key={item.path}
                  item={item}
                  selected={isSelected(item.path)}
                  onClick={() => navigateTo(item.path)}
                />
              ))}
            </List>
          </Box>
        ))}
      </Box>

      {/* Privacy status */}
      <Box
        sx={{
          borderTop: '1px solid',
          borderColor: (t) => getAppThemeTokens(t).surfaceBorder,
          pb: 1.25,
          pt: 0.75,
        }}
      >
        <Stack
          direction="row"
          spacing={0.8}
          sx={{
            alignItems: "center",
            px: 2.75,
            pt: 0.75
          }}>
          <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'success.main', boxShadow: (theme) => getAppThemeTokens(theme).glow.success }} />
          <Typography
            variant="caption"
            sx={{
              color: "text.secondary",
              fontSize: '0.68rem'
            }}>
            {t('sidebar.privacy')}
          </Typography>
        </Stack>
      </Box>
    </Drawer>
  );
}
