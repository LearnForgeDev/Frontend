import type { SxProps, Theme } from '@mui/material/styles';
import {
  APP_COLLAPSED_SIDEBAR_WIDTH_PX,
  APP_MOBILE_NAV_HEIGHT_PX,
  APP_SIDEBAR_WIDTH_PX,
} from './AppShell.const';

const sidebarTransition = '250ms cubic-bezier(0.22, 1, 0.36, 1)';

export const rootSx: SxProps<Theme> = {
  '--app-sidebar-width': `${APP_SIDEBAR_WIDTH_PX}px`,
  minHeight: '100vh',
  backgroundColor: 'var(--app-background)',
  color: 'var(--app-text)',
};

export const sidebarSx: SxProps<Theme> = {
  display: { xs: 'none', lg: 'flex' },
  position: 'fixed',
  inset: '0 auto 0 0',
  width: 'var(--app-sidebar-width)',
  transition: `width ${sidebarTransition}`,
  flexDirection: 'column',
  overflowX: 'hidden',
  overflowY: 'auto',
  borderRight: '1px solid var(--app-border)',
  backgroundColor: 'var(--app-surface)',
  zIndex: 1200,
};

export const schoolSwitcherWrapSx: SxProps<Theme> = {
  flexShrink: 0,
  px: 1.5,
  py: 2,
};

export const navigationSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  gap: 0.5,
  px: 1.5,
};

export const navigationItemSx: SxProps<Theme> = {
  minHeight: 46,
  borderRadius: '14px',
  gap: 1.25,
  px: 1.5,
  color: 'var(--app-text-muted)',
  '& .MuiListItemIcon-root': {
    minWidth: 0,
    color: 'inherit',
  },
  '&.Mui-selected': {
    color: 'var(--app-primary-strong)',
    backgroundColor: 'var(--app-primary-soft)',
  },
  '&.Mui-selected:hover': {
    backgroundColor: 'var(--app-primary-soft-strong)',
  },
  '&:hover': {
    color: 'var(--app-text)',
    backgroundColor: 'var(--app-surface-muted)',
  },
  '&:active': {
    transform: 'translateY(1px)',
  },
  '&:focus-visible': {
    outline: '3px solid var(--app-primary)',
    outlineOffset: 2,
  },
};

export const mainSx: SxProps<Theme> = {
  ml: { xs: 0, lg: 'var(--app-sidebar-width)' },
  transition: { lg: `margin-left ${sidebarTransition}` },
  height: '100dvh',
  boxSizing: 'border-box',
  pb: { xs: `${APP_MOBILE_NAV_HEIGHT_PX}px`, lg: 0 },
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
};

export const headerSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: { xs: 1, sm: 2 },
  px: { xs: 2, sm: 3 },
  py: 1,
  minHeight: 60,
  flexShrink: 0,
  borderBottom: '1px solid var(--app-border)',
  backgroundColor: 'var(--app-surface)',
};

export const headerTitleSx: SxProps<Theme> = {
  flex: '1 1 10rem',
  minWidth: 0,
  fontSize: { xs: '1.25rem', sm: '1.5rem' },
  fontWeight: 800,
  overflowWrap: 'anywhere',
};

export const headerActionsSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 1,
  maxWidth: '100%',
};

export const backButtonSx: SxProps<Theme> = {
  width: 44,
  height: 44,
  border: '1px solid var(--app-border-strong)',
  color: 'var(--app-text)',
};

export const contentSx: SxProps<Theme> = {
  flex: 1,
  minHeight: 0,
  minWidth: 0,
  width: '100%',
  boxSizing: 'border-box',
  overflow: 'auto',
  display: 'flex',
  flexDirection: 'column',
};

export const paddedContentSx: SxProps<Theme> = {
  ...contentSx,
  p: { xs: 2, sm: 3, lg: 4 },
};

export const mobileNavigationSx: SxProps<Theme> = {
  display: { xs: 'flex', lg: 'none' },
  position: 'fixed',
  inset: 'auto 0 0',
  height: APP_MOBILE_NAV_HEIGHT_PX,
  borderTop: '1px solid var(--app-border)',
  backgroundColor: 'var(--app-surface)',
  zIndex: 1200,
  '& .MuiBottomNavigationAction-root': {
    minWidth: 0,
    color: 'var(--app-text-muted)',
  },
  '& .Mui-selected': {
    color: 'var(--app-primary-strong)',
  },
};

export const moreSheetSx: SxProps<Theme> = {
  borderTopLeftRadius: '24px',
  borderTopRightRadius: '24px',
  p: 2,
  backgroundColor: 'var(--app-surface)',
};

export const collapsedRootSx: SxProps<Theme> = {
  ...rootSx,
  '--app-sidebar-width': `${APP_COLLAPSED_SIDEBAR_WIDTH_PX}px`,
};

export const collapsedNavigationItemSx: SxProps<Theme> = {
  ...navigationItemSx,
  justifyContent: 'center',
  px: 0,
  gap: 0,
};

export const navigationLabelSx: SxProps<Theme> = {
  '& .MuiListItemText-primary': {
    fontWeight: 700,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
};

export const sidebarFooterSx: SxProps<Theme> = {
  flexDirection: 'column',
  alignItems: 'center',
  gap: 1,
  flexShrink: 0,
  maxWidth: 'calc(var(--app-sidebar-width) - 1px)',
  mt: 'auto',
  p: 1.5,
  display: 'flex',
  justifyContent: 'center',
};

export const sidebarToggleSx: SxProps<Theme> = {
  width: '100%',
  height: 44,
  justifyContent: 'flex-start',
  gap: 1.25,
  px: 1.5,
  fontSize: '0.875rem',
  fontWeight: 700,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  color: 'var(--app-text-muted)',
  borderRadius: '14px',
  '& .MuiSvgIcon-root': { flexShrink: 0 },
  '&:hover': {
    color: 'var(--app-text)',
    backgroundColor: 'var(--app-surface-muted)',
  },
  '&.Mui-focusVisible': {
    outline: '3px solid var(--app-primary)',
    outlineOffset: 2,
  },
};

export const collapsedSidebarToggleSx: SxProps<Theme> = {
  ...sidebarToggleSx,
  width: 44,
  justifyContent: 'center',
  gap: 0,
  px: 0,
};
