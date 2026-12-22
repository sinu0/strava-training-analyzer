import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import MenuIcon from '@mui/icons-material/Menu';
import PedalBikeOutlinedIcon from '@mui/icons-material/PedalBikeOutlined';
import { Box, Divider, IconButton, List, ListItemButton, ListItemIcon, ListItemText, Popover, Stack, Tooltip, Typography } from '@mui/material';
import { lazy, Suspense, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useColorMode } from '@/context/ThemeModeContext';
import { useI18n } from '@/i18n';
import AppTopBar from '@/ui/AppTopBar';
import BrandMark from '@/ui/BrandMark';
import RoundAction from '@/ui/RoundAction';
import SearchField from '@/ui/SearchField';
import StatusPill from '@/ui/StatusPill';


// Sync status pulls the analytics hooks; loading it after first paint keeps the entry chunk small.
const TopBarSyncButton = lazy(() => import('@/components/layout/TopBarSyncButton'));

interface TopBarProps {
  onToggleSidebar: () => void;
  showBrand?: boolean;
}

/**
 * The app shell's `AppTopBar` (flat): menu toggle (phones only — desktop has the icon rail), wordmark,
 * search, data source, sync, language, theme and profile.
 */
export default function TopBar({
  onToggleSidebar,
  showBrand = true,
}: TopBarProps) {
  const navigate = useNavigate();
  const { mode, toggleMode } = useColorMode();
  const { language, t, toggleLanguage } = useI18n();
  const themeToggleLabel = mode === 'dark' ? t('topBar.enableLightMode') : t('topBar.enableDarkMode');
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const handleSearch = (value: string) => {
    const term = value.trim();
    if (!term) return;
    navigate(`/activities?q=${encodeURIComponent(term)}`);
  };

  return (
    <>
      <Box sx={{ position: 'sticky', top: 0, zIndex: (theme) => theme.zIndex.appBar + 1 }}>
        <AppTopBar
          variant="flat"
          brand={showBrand ? (
            <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', minWidth: 0 }}>
              <Box sx={{ display: { xs: 'flex', md: 'none' } }}>
                <BrandMark size={32} icon={<PedalBikeOutlinedIcon />} />
              </Box>
              {/* below 390 px the name would push the actions off the screen; the logo stays */}
              <Typography variant="h4" component="p" noWrap sx={{ '@media (max-width: 389px)': { display: 'none' } }}>Training Lab</Typography>
              <Typography variant="body2" noWrap sx={{ display: { xs: 'none', lg: 'block' } }}>{t('sidebar.tagline')}</Typography>
            </Stack>
          ) : null}
          menu={(
            <Box sx={{ display: { md: 'none' } }}>
              <IconButton edge="start" aria-label={t('topBar.toggleMenu')} onClick={onToggleSidebar}><MenuIcon /></IconButton>
            </Box>
          )}
          search={(
            <SearchField
              value={searchTerm}
              onChange={setSearchTerm}
              onSubmit={handleSearch}
              placeholder={t('topBar.searchPlaceholder')}
              ariaLabel={t('topBar.searchLabel')}
            />
          )}
          actions={(
            <>
              <Box sx={{ display: { xs: 'none', sm: 'flex' } }}><StatusPill tone="success" variant="outline" size="sm" label="LOCAL" /></Box>
              <Suspense fallback={null}>
                <TopBarSyncButton />
              </Suspense>
              <Tooltip title={t('topBar.switchLanguage')}>
                <RoundAction variant="bubble" size="md" aria-label={`${language.toUpperCase()}: ${t('topBar.switchLanguage')}`} onClick={toggleLanguage}
                  icon={<Typography component="span" variant="caption">{language.toUpperCase()}</Typography>} />
              </Tooltip>
              <Tooltip title={themeToggleLabel}>
                <RoundAction variant="bubble" size="md" aria-label={themeToggleLabel} aria-pressed={mode === 'light'} onClick={toggleMode}
                  icon={mode === 'dark' ? <LightModeOutlinedIcon /> : <DarkModeOutlinedIcon />} />
              </Tooltip>
              <RoundAction variant="accentOutline" shape="circle" size="md" aria-label={t('topBar.profileMenu')}
                onClick={(e) => setAnchor(e.currentTarget)} icon={<PedalBikeOutlinedIcon />} />
            </>
          )}
        />
      </Box>
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { mt: 1, minWidth: 180 } } }}
      >
        <Box sx={{ px: 2, py: 1.5 }}>
          <Typography variant="h4" component="p">{t('topBar.user')}</Typography>
        </Box>
        <Divider />
        <List disablePadding sx={{ py: 0.5 }}>
          <ListItemButton
            onClick={() => {
              setAnchor(null);
              navigate('/profile');
            }}
            sx={{ py: 0.75, px: 2 }}
          >
            <ListItemIcon sx={{ minWidth: 32 }}>
              <AccountCircleIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary={t('topBar.profile')} slotProps={{ primary: { variant: 'body2' } }} />
          </ListItemButton>
        </List>
      </Popover>
    </>
  );
}
