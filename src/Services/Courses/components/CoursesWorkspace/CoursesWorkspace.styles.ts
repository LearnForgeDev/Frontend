import type { SxProps, Theme } from '@mui/material';

export const styles: Record<string, SxProps<Theme>> = {
  page: { display: 'flex', flexDirection: 'column', gap: 2.5 },
  primaryButton: { textTransform: 'none', borderRadius: 2, boxShadow: 'none', fontWeight: 700, minHeight: 44 },
  search: { width: { xs: '100%', sm: 360 }, backgroundColor: 'var(--admin-surface)' },
  toolbar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' },
};
