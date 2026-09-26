import { Alert, Box, Snackbar } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';

import { useI18n } from '@/i18n';
import { getAppThemeTokens } from '@/theme/theme';
import { STATUS_COLORS, alphaColor } from '@/utils/colors';

import MobileBottomNav from './MobileBottomNav';
import Sidebar from './Sidebar';
import TopBar from './TopBar';

const SIDEBAR_WIDTH = 260;
// Lazy: the required-RPE dialog must not grow the entry bundle.
const RpeRequiredDialog = lazy(() => import('@/features/feedback/RpeRequiredDialog'));

/**
 * Composes the app shell with the sidebar, top bar, routed content, and Strava notice.
 */
export default function AppLayout() {
  const theme = useTheme();
  const { t } = useI18n();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [sidebarOpen, setSidebarOpen] = useState(() => !isMobile);
  const [oauthNoticeOpen, setOauthNoticeOpen] = useState(true);
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = new URLSearchParams(location.search);
  const stravaState = searchParams.get('strava');
  const showStravaConnected = stravaState === 'connected' && oauthNoticeOpen;

  const handleCloseOauthNotice = () => {
    setOauthNoticeOpen(false);
    if (stravaState === 'connected') {
      searchParams.delete('strava');
      const nextSearch = searchParams.toString();
      navigate(
        {
          pathname: location.pathname,
          search: nextSearch ? `?${nextSearch}` : '',
        },
        { replace: true },
      );
    }
  };

  useEffect(() => {
    setSidebarOpen(!isMobile);
  }, [isMobile]);

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <Box
        component="a"
        href="#main-content"
        sx={{
          position: 'fixed',
          left: 16,
          top: 12,
          zIndex: (currentTheme) => currentTheme.zIndex.tooltip + 1,
          px: 2,
          py: 1,
          borderRadius: 2,
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
          fontWeight: 800,
          textDecoration: 'none',
          transform: 'translateY(-160%)',
          '&:focus': { transform: 'translateY(0)' },
        }}
      >
        {t('common.skipToContent')}
      </Box>
      <Snackbar
        open={showStravaConnected}
        autoHideDuration={5000}
        onClose={handleCloseOauthNotice}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert
          severity="success"
          variant="filled"
          onClose={handleCloseOauthNotice}
          sx={{
            width: '100%',
            fontWeight: 700,
            boxShadow: `0 12px 32px ${alphaColor(STATUS_COLORS.success, 0.28)}`,
          }}
        >
          {t('common.stravaConnected')}
        </Alert>
      </Snackbar>
      <Sidebar
        width={SIDEBAR_WIDTH}
        open={sidebarOpen}
        onNavigateComplete={() => {
          if (isMobile) {
            setSidebarOpen(false);
          }
        }}
      />
      <Box sx={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <TopBar
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          showBrand={isMobile || !sidebarOpen}
        />
        <Box
          component="main"
          id="main-content"
          tabIndex={-1}
          sx={{
            flexGrow: 1,
            position: 'relative',
            px: (theme) => getAppThemeTokens(theme).space.page,
            py: { xs: 3, sm: 3.5, md: 4 },
            pb: { xs: 11, md: 4 },
            bgcolor: 'background.default',
          }}
        >
          <Outlet />
        </Box>
        <MobileBottomNav />
      </Box>
      <Suspense fallback={null}>
        <RpeRequiredDialog />
      </Suspense>
    </Box>
  );
}
