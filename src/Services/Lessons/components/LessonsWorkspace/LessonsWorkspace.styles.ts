export const styles = {
  root: { display: 'flex', flexDirection: 'column', minHeight: 0, gap: 3, p: { xs: 2, md: 3 } },
  search: { width: '100%', maxWidth: 380, '& .MuiOutlinedInput-root': { bgcolor: 'var(--app-surface-muted)' } },
  content: { flexGrow: 1 },
  grid: { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' }, gap: { xs: 2, md: 2.5 } },
  skeleton: { borderRadius: 2 },
} as const;
