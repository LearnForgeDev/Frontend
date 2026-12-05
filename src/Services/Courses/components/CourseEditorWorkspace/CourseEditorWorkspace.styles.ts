import type { SxProps, Theme } from '@mui/material/styles';

export const styles = {
  form: { minWidth: 0 },
  header: {
    position: 'sticky', top: 0, zIndex: 2, backgroundColor: 'var(--app-surface)',
    borderBottom: '1px solid var(--app-border)',
  },
  frame: { maxWidth: 1200, width: '100%', mx: 'auto', px: { xs: 2, sm: 3, lg: 4 } },
  heading: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end',
    flexWrap: { xs: 'wrap', sm: 'nowrap' }, gap: { xs: 0.5, sm: 2 }, py: { xs: 1.5, sm: 2.5 },
  },
  titleGroup: { minWidth: 0 },
  title: { fontSize: { xs: '1.45rem', sm: '2rem' }, fontWeight: 800, lineHeight: 1.2, overflowWrap: 'anywhere' },
  back: { color: 'var(--app-text-muted)', minHeight: 32, ml: -1 },
  actions: { display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 1 },
  cancel: { display: { xs: 'none', sm: 'inline-flex' }, color: 'var(--app-text-muted)' },
  tabs: { minHeight: 44, '& .MuiTab-root': { fontWeight: 750, textTransform: 'none', minHeight: 44 } },
  body: { pt: { xs: 2, sm: 3, lg: 4 }, pb: 4, '& > * + *': { mt: 2 } },
  panel: {
    width: '100%', maxWidth: 700, display: 'grid', gap: 2,
    p: { xs: 2, sm: 3 }, border: '1px solid var(--app-border)',
    borderRadius: '22px', bgcolor: 'var(--app-surface)',
  },
  dialogActions: { flexWrap: 'wrap', justifyContent: 'flex-end', px: 3, pb: 2, rowGap: 1 },
} satisfies Record<string, SxProps<Theme>>;
