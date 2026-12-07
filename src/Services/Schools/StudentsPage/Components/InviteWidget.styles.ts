import type { SxProps, Theme } from '@mui/material/styles';
import type { getInviteStatus } from './InviteWidget.utils';

export const cardSx: SxProps<Theme> = {
  width: '100%',
  maxWidth: 760,
  p: { xs: 2, sm: 3 },
  border: '1px solid var(--app-border)',
  borderRadius: '22px',
  backgroundColor: 'var(--app-surface)',
  boxShadow: 'var(--app-shadow-sm)',
};

export const appBarSx: SxProps<Theme> = {
  borderBottom: '1px solid var(--app-border)',
  backgroundColor: 'var(--app-surface)',
};

export const toolbarSx: SxProps<Theme> = {
  gap: 1,
};

export const dialogTitleSx: SxProps<Theme> = {
  fontSize: '1.1rem',
  fontWeight: 800,
};

export const dialogContentSx: SxProps<Theme> = {
  minHeight: 'calc(100vh - 64px)',
  display: 'grid',
  placeItems: 'center',
  p: { xs: 2, sm: 4 },
  backgroundColor: 'var(--app-background)',
};

export const headerSx: SxProps<Theme> = { mb: 2.5 };
export const titleSx: SxProps<Theme> = { fontSize: '1.1rem', fontWeight: 800 };
export const subtitleSx: SxProps<Theme> = { mt: 0.5, color: 'var(--app-text-muted)', fontSize: '0.86rem' };

export const fieldsSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
  gap: 1.5,
  alignItems: 'start',
};

export const submitButtonSx: SxProps<Theme> = {
  gridColumn: { sm: '1 / -1' },
};

export const errorSx: SxProps<Theme> = { mt: 2 };

export const resultSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: '160px minmax(0, 1fr)' },
  gap: 2.5,
  alignItems: 'center',
  mt: 3,
  p: 2,
  borderRadius: '18px',
  backgroundColor: 'var(--app-surface-subtle)',
};

export const qrSx: SxProps<Theme> = {
  width: 160,
  height: 160,
  display: 'grid',
  placeItems: 'center',
  p: 1.25,
  borderRadius: '14px',
  backgroundColor: '#ffffff',
};

export const tokenSx: SxProps<Theme> = {
  p: 1.5,
  border: '1px solid var(--app-border)',
  borderRadius: '12px',
  bgcolor: 'var(--app-surface)',
  fontFamily: 'monospace',
  fontSize: '0.82rem',
  wordBreak: 'break-all',
};

export const resultTitleSx: SxProps<Theme> = {
  fontWeight: 800,
  mb: 1,
};

export const copyButtonSx: SxProps<Theme> = { mt: 1.5 };

const compact = '@container (max-width: 800px)';

export const sectionSx = { gap: 1.5, width: '100%', maxWidth: 1120, minWidth: 0, containerType: 'inline-size' };
export const headingSx = { fontWeight: 800, letterSpacing: '-0.02em' };
export const noticeSx = {
  p: 2.5,
  border: '1px solid var(--app-border)',
  borderRadius: '16px',
  backgroundColor: 'var(--app-surface)',
};

export const tableContainerSx = {
  ...noticeSx,
  p: 0,
  overflow: 'hidden',
};

export const tableSx: SxProps<Theme> = {
  fontVariantNumeric: 'tabular-nums',
  '& .MuiTableCell-root': { borderColor: 'var(--app-border)', color: 'var(--app-text)' },
  '& .MuiTableBody-root:last-of-type > .MuiTableRow-root:last-child > .MuiTableCell-root': { borderBottom: 0 },
  '& .MuiButton-root:focus-visible': { outline: '2px solid var(--app-primary)', outlineOffset: 2 },
  [compact]: { display: 'block', '& .MuiTableBody-root': { display: 'block' } },
};

export const tableHeadSx: SxProps<Theme> = {
  backgroundColor: 'var(--app-surface-subtle)',
  '& .MuiTableCell-root': { py: 1.25, color: 'var(--app-text-muted)', fontSize: '0.8125rem', fontWeight: 750 },
  [compact]: { position: 'absolute', width: '1px', height: '1px', clipPath: 'inset(50%)', overflow: 'hidden', whiteSpace: 'nowrap' },
};

export const summarySx: SxProps<Theme> = {
  '& .MuiTableCell-root': { py: 1.25 },
  '& .invite-field-label': { display: 'none' },
  [compact]: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: '10px 12px',
    alignItems: 'center',
    px: 1.5,
    py: 1.5,
    borderBottom: '1px solid var(--app-border)',
    '.MuiTableBody-root:last-of-type > &:last-child': { borderBottom: 0 },
    '& .MuiTableCell-root': { display: 'block', minWidth: 0, p: 0, border: 0, overflowWrap: 'anywhere' },
    '& .invite-field-label': { display: 'block', color: 'var(--app-text-muted)', fontSize: '0.75rem', fontWeight: 650 },
    '& .invite-edit-cell': { alignSelf: 'end' },
  },
};

export const roleSx = { display: 'flex', alignItems: 'center', gap: 1, fontWeight: 750 };
export const iconSx = {
  display: 'grid',
  placeItems: 'center',
  flexShrink: 0,
  width: 32,
  height: 32,
  borderRadius: '10px',
  color: 'var(--app-primary-strong)',
  backgroundColor: 'var(--app-primary-soft)',
  [compact]: { display: 'none' },
};

const statusColor = {
  Активна: 'var(--app-success)',
  Истекла: 'var(--app-text-muted)',
  'Лимит исчерпан': 'var(--app-warning)',
  Удалена: 'var(--app-text-muted)',
};

export const statusSx = (status: ReturnType<typeof getInviteStatus>): SxProps<Theme> => ({
  height: 'auto',
  minHeight: 26,
  maxWidth: '100%',
  color: 'var(--app-text)',
  backgroundColor: `color-mix(in srgb, ${statusColor[status]} 13%, var(--app-surface))`,
  '& .MuiChip-label': { whiteSpace: 'normal', px: 1.25, py: 0.25, fontWeight: 700 },
  [compact]: { float: 'right' },
});

export const dateSx = { color: 'var(--app-text-muted)' };
export const editButtonSx = {
  px: 1.25,
  whiteSpace: 'nowrap',
  '&[aria-expanded="true"]': { backgroundColor: 'var(--app-primary-soft)' },
  '&[aria-disabled="true"]': { color: 'var(--app-text-muted)' },
};
export const historyButtonSx = {
  minWidth: 48,
  color: 'var(--app-text)',
  backgroundColor: 'var(--app-surface-subtle)',
  '&:hover': { backgroundColor: 'var(--app-surface-muted)' },
  '& .MuiButton-endIcon': { ml: 0.25 },
};

export const detailRowSx: SxProps<Theme> = {
  backgroundColor: 'var(--app-surface-subtle)',
  '& .MuiTableCell-root': { py: 2 },
  [compact]: { display: 'block', '& .MuiTableCell-root': { display: 'block', px: 1.5 } },
};

export const saveButtonSx = {
  '&[aria-disabled="true"], &[aria-disabled="true"]:hover': {
    color: 'var(--app-text-muted)',
    backgroundColor: 'var(--app-surface-muted)',
  },
};

export const editorSx = { display: 'grid', gap: 1.5 };
export const editorFieldsSx = {
  display: 'grid',
  gridTemplateColumns: 'minmax(160px, 220px) minmax(215px, 280px)',
  gap: 1.5,
  [compact]: { gridTemplateColumns: 'minmax(0, 1fr)' },
};
export const editorActionsSx = { display: 'flex', flexWrap: 'wrap', gap: 1 };
export const linkActionsSx = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 0.5,
  ml: 'auto',
  [compact]: { width: '100%', ml: 0 },
};
export const historySx = {
  m: 0,
  p: 0,
  listStyle: 'none',
  '& > li': { display: 'flex', flexWrap: 'wrap', gap: '2px 16px', py: 0.5, overflowWrap: 'anywhere' },
};
