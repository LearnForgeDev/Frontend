export const styles = {
  root: { width: '100%', display: 'flex', flexDirection: { xs: 'column', md: 'row' }, flex: '1 0 auto', minWidth: 0, backgroundColor: 'var(--app-surface)' },
  body: { position: 'relative', minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', borderLeft: { md: '1px solid var(--app-border)' }, backgroundColor: 'var(--app-surface-strong)' },
  calendar: (loading: boolean) => ({ minHeight: 160, visibility: loading ? 'hidden' : 'visible' }),
  loading: { position: 'absolute', inset: 0, height: '100%', borderRadius: 0 },
  list: { p: { xs: 2, sm: 3 } },
} as const;
