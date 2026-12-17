export const styles = {
  sidebar: { width: 238, flexShrink: 0, alignSelf: 'flex-start', position: 'sticky', top: 0, p: 1.5 },
  createButton: { width: { md: '100%' }, minWidth: 44, minHeight: 44, px: { xs: 0, md: 1.5 }, '& .MuiButton-startIcon': { mx: { xs: 0, md: 1 } } },
  createLabel: { display: { xs: 'none', md: 'inline' } },
  mobileBar: { p: 1, flexShrink: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1, borderBottom: '1px solid var(--app-border)' },
  mobileNav: { display: 'flex', alignItems: 'center' },
  period: { fontSize: { xs: '0.95rem', md: '1.05rem' }, fontWeight: 400, color: 'var(--app-text-muted)' },
} as const;
