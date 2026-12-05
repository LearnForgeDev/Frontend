import { useCallback, useRef, useState } from 'react';
import { Box, ButtonBase, Tooltip } from '@mui/material';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { matchPath, Outlet, useLocation, useNavigate } from 'react-router-dom';
import type { UserSchoolInfo } from '@/Endpoints/schools/schools.contract.type';
import { getPaidService, mockPaymentsEnabled } from '@/Services/Payments/payments.const';
import { useServiceAccess } from '@/Services/Payments/hooks/usePayments';
import ProfileButton from '@/Services/Profile/components/ProfileButton/ProfileButton';
import WorkspaceFrame from './components/WorkspaceFrame/WorkspaceFrame';
import DesktopNavigation from './components/DesktopNavigation/DesktopNavigation';
import MobileNavigation from './components/MobileNavigation/MobileNavigation';
import SchoolSwitcher from './components/SchoolSwitcher/SchoolSwitcher';
import { useCurrentSchool } from './hooks/useCurrentSchool';
import { WorkspaceExitContext } from './hooks/useWorkspaceExit';
import type { WorkspaceExitHandler } from './hooks/useWorkspaceExit.type';
import { getVisibleNavigationItems } from './utils/getVisibleNavigationItems';
import type { AppNavigationItem } from './AppShell.type';
import { APP_DESKTOP_NAVIGATION_ID, APP_STANDALONE_PAGE_TITLES, SIDEBAR_COLLAPSE_LABEL, SIDEBAR_EXPAND_LABEL } from './AppShell.const';
import * as S from './AppShell.styles';

export default function AppShell() {
  const navigate = useNavigate();
  const exitGuard = useRef<WorkspaceExitHandler | null>(null);
  const registerExitGuard = useCallback((guard: WorkspaceExitHandler | null) => {
    exitGuard.current = guard;
  }, []);
  const [isSidebarCollapsed, setSidebarCollapsed] = useState(false);
  const sidebarToggleLabel = isSidebarCollapsed ? SIDEBAR_EXPAND_LABEL : SIDEBAR_COLLAPSE_LABEL;
  const location = useLocation();
  const { schoolPublicId, school, capabilities, schoolsQuery, selectSchool } = useCurrentSchool();
  const schools = schoolsQuery.data ?? [];
  const hasSchools = schools.length > 0;
  const hasPaid = useServiceAccess(schoolPublicId);
  const navigationItems = schoolPublicId ? getVisibleNavigationItems(capabilities).filter(item => {
    if (item.id === 'payments') {
      return mockPaymentsEnabled();
    }
    const service = getPaidService(item.path);
    return !service || hasPaid(service.id);
  }) : [];
  const activeItem = navigationItems.find((item) => (
    location.pathname === `/app/${item.path}` || location.pathname.startsWith(`/app/${item.path}/`) ||
    (item.id === 'subscription' && location.pathname === '/app/settings')
  ));
  const fallbackTitle = activeItem?.label ?? Object.entries(APP_STANDALONE_PAGE_TITLES)
    .find(([path]) => matchPath(path, location.pathname))?.[1];
  const fallbackHeader = fallbackTitle ? { title: fallbackTitle, padded: activeItem?.id === 'courses' } : undefined;

  const exit = (action: () => void) => {
    if (exitGuard.current) {
      exitGuard.current(action);
      return;
    }
    action();
  };
  const handleSelectSchool = (next: UserSchoolInfo) => {
    if (next.schoolPublicId !== schoolPublicId) {
      exit(() => selectSchool(next));
    }
  };
  const handleSelectNavigation = (item: AppNavigationItem) => {
    if (schoolPublicId) {
      exit(() => navigate(`/app/${item.path}`));
    }
  };

  return (
    <WorkspaceExitContext.Provider value={{ run: exit, register: registerExitGuard }}>
      <Box sx={isSidebarCollapsed ? S.collapsedRootSx : S.rootSx}>
        <Box component="aside" sx={S.sidebarSx}>
          {hasSchools && (
            <Box sx={S.schoolSwitcherWrapSx}>
              <SchoolSwitcher
                schools={schools}
                currentSchool={school}
                iconOnly={isSidebarCollapsed}
                onSelectSchool={handleSelectSchool}
                onOpenSchoolList={() => exit(() => navigate('/app/schools'))}
              />
            </Box>
          )}

          <Box sx={S.navigationSx}>
            <DesktopNavigation
              items={navigationItems}
              activeItemId={activeItem?.id}
              collapsed={isSidebarCollapsed}
              onSelect={handleSelectNavigation}
            />
          </Box>

          <Box sx={S.sidebarFooterSx}>
            <ProfileButton compact={isSidebarCollapsed} />
            <Tooltip title={isSidebarCollapsed ? sidebarToggleLabel : ''} placement="right">
              <ButtonBase
                aria-label={sidebarToggleLabel}
                aria-expanded={!isSidebarCollapsed}
                aria-controls={APP_DESKTOP_NAVIGATION_ID}
                onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
                sx={isSidebarCollapsed ? S.collapsedSidebarToggleSx : S.sidebarToggleSx}
              >
                {isSidebarCollapsed ? <ChevronRightRoundedIcon /> : <ChevronLeftRoundedIcon />}
                {!isSidebarCollapsed && sidebarToggleLabel}
              </ButtonBase>
            </Tooltip>
          </Box>
        </Box>

        <Box sx={S.mainSx}>
          <WorkspaceFrame fallbackHeader={fallbackHeader}><Outlet /></WorkspaceFrame>
        </Box>

        <MobileNavigation
          items={navigationItems}
          activeItemId={activeItem?.id}
          onSelect={handleSelectNavigation}
          schools={schools}
          currentSchool={school}
          onSelectSchool={handleSelectSchool}
          onOpenSchoolList={() => exit(() => navigate('/app/schools'))}
        />
      </Box>
    </WorkspaceExitContext.Provider>
  );
}
