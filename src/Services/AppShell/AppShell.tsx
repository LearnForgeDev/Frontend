import { useCallback, useRef, useState } from 'react';
import { Box, ButtonBase, Tooltip } from '@mui/material';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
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
import { APP_DESKTOP_NAVIGATION_ID, SIDEBAR_COLLAPSE_LABEL, SIDEBAR_EXPAND_LABEL } from './AppShell.const';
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
  const navigationItems = schoolPublicId ? getVisibleNavigationItems(capabilities) : [];
  const activeItem = navigationItems.find((item) => (
    location.pathname === `/app/${item.path}` || location.pathname.startsWith(`/app/${item.path}/`)
  ));

  const exit = (action: () => void) => {
    if (exitGuard.current) {
      exitGuard.current(action);
      return;
    }
    action();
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
                onSelectSchool={next => exit(() => selectSchool(next))}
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
          <WorkspaceFrame><Outlet /></WorkspaceFrame>
        </Box>

        <MobileNavigation
          items={navigationItems}
          activeItemId={activeItem?.id}
          onSelect={handleSelectNavigation}
          schools={schools}
          currentSchool={school}
          onSelectSchool={next => exit(() => selectSchool(next))}
          onOpenSchoolList={() => exit(() => navigate('/app/schools'))}
        />
      </Box>
    </WorkspaceExitContext.Provider>
  );
}
