import type { SxProps, Theme } from '@mui/material/styles';

export const loadingSx: SxProps<Theme> = {
  minHeight: 220,
  display: 'grid',
  placeItems: 'center',
};

export const cardSx: SxProps<Theme> = {
  overflowX: 'auto',
  backgroundColor: 'var(--app-surface-strong)',
};

export const tableSx: SxProps<Theme> = {
  tableLayout: { xs: 'fixed', sm: 'auto' },
  '& .MuiTableCell-root': { px: { xs: 1.5, sm: 2 } },
};

export const actionCellSx: SxProps<Theme> = {
  width: { xs: 90, sm: 'auto' },
};

export const compactGroupsSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 0.5,
  mt: 0.5,
  color: 'var(--app-text-muted)',
  fontSize: '0.75rem',
};

export const groupChipSx: SxProps<Theme> = {
  maxWidth: '100%',
  m: { xs: 0, sm: 0.25 },
};

export const studentCellSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 1.25,
};

export const studentNameSx: SxProps<Theme> = {
  fontWeight: 750,
};

export const avatarSx: SxProps<Theme> = {
  width: 38,
  height: 38,
  bgcolor: 'var(--app-primary-soft)',
  color: 'var(--app-primary-strong)',
  fontSize: '0.78rem',
  fontWeight: 800,
};

export const emptySx: SxProps<Theme> = {
  p: 5,
  textAlign: 'center',
  border: '1px dashed var(--app-border-strong)',
  borderRadius: '22px',
  color: 'var(--app-text-muted)',
};
