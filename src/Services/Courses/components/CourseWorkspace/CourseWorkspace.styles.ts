import type { SxProps, Theme } from '@mui/material';

export const styles: Record<string, SxProps<Theme>> = {
  page: { display: 'flex', flexDirection: 'column', gap: 2.5 },
  titleGroup: { display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 },
  description: { color: 'var(--admin-muted)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxWidth: 760 },
  actions: { display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' },
  button: { textTransform: 'none', borderRadius: 2, fontWeight: 700 },
  meta: { display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' },
  tabs: { alignSelf: 'flex-start', maxWidth: '100%', overflowX: 'auto' },
  deleteContent: { display: 'flex', flexDirection: 'column', gap: 2, pt: 1 },
  error: { color: 'error.main' },
};
