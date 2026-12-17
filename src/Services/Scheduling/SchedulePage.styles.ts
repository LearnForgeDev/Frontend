export const styles = {
  root: { width: '100%', display: 'flex', flexDirection: { xs: 'column', md: 'row' }, flex: '1 0 auto', minWidth: 0, backgroundColor: 'var(--app-surface)' },
  body: { minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', borderLeft: { md: '1px solid var(--app-border)' }, backgroundColor: 'var(--app-surface-strong)' },
  calendar: { minHeight: 160 },
  loading: { flex: 1, minHeight: 0, borderRadius: 0 },
  list: { p: { xs: 2, sm: 3 } },
} as const;
