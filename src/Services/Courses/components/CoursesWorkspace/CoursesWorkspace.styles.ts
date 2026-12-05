import type { SxProps, Theme } from '@mui/material';

export const styles: Record<string, SxProps<Theme>> = {
  page: { display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 2.75 } },
  primaryButton: { minHeight: 44 },
  search: {
    width: 384,
    minWidth: 0,
    '& .MuiOutlinedInput-root': { minHeight: 46, backgroundColor: 'var(--app-surface)' },
    '& .MuiOutlinedInput-notchedOutline': { borderColor: 'var(--app-border-strong)' },
    '& .MuiInputBase-input::placeholder': { color: 'var(--app-text-muted)', opacity: 1 },
    '& .MuiInputAdornment-root': { color: 'var(--app-text-muted)' },
  },
  toolbar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 },
  count: { flexShrink: 0, color: 'var(--app-text-muted)', fontVariantNumeric: 'tabular-nums' },
};
