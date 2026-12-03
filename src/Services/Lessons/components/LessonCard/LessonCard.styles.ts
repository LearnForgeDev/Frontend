import type { SxProps, Theme } from '@mui/material';

export const styles: Record<string, SxProps<Theme>> = {
  card: {
    height: '100%', minWidth: 0, cursor: 'pointer', boxShadow: 'none', background: 'transparent',
    borderRadius: '12px', '&:focus-visible': { outline: '3px solid var(--app-focus)', outlineOffset: 2 },
  },
  cardSelected: { outline: '2px solid var(--app-primary)' },
};
