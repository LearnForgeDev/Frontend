import type { SxProps, Theme } from '@mui/material';

export const styles: Record<string, SxProps<Theme>> = {
  library: {
    '--course-columns': '44px minmax(0, 1fr) 126px 20px',
    '--course-gutter': '24px',
    '--course-column-gap': '16px',
    border: '1px solid var(--app-border)',
    borderRadius: { xs: '16px', sm: '20px' },
    overflow: 'hidden',
    backgroundColor: 'var(--app-surface)',
  },
  header: {
    display: { xs: 'none', sm: 'grid' },
    gridTemplateColumns: 'var(--course-columns)',
    columnGap: 'var(--course-column-gap)',
    paddingInline: 'var(--course-gutter)',
    alignItems: 'center',
    minHeight: 48,
    backgroundColor: 'var(--app-surface-subtle)',
    borderBottom: '1px solid var(--app-border)',
    color: 'var(--app-text-muted)',
    fontSize: '0.8125rem',
    fontWeight: 700,
  },
  courseColumn: { gridColumn: '1 / 3' },
  list: { listStyle: 'none', p: 0, m: 0 },
};
