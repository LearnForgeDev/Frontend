const surface = {
  backgroundColor: 'var(--app-surface-strong)',
  border: '1px solid var(--app-border)',
  borderRadius: '18px',
};

export const styles = {
  root: {
    display: 'grid',
    gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) 308px' },
    gap: { xs: 2, md: 3 },
    alignItems: 'start',
  },
  calendar: {
    ...surface,
    p: { xs: 1.5, md: 2.25 },
    gridColumn: { md: 2 },
    gridRow: 1,
    position: { md: 'sticky' },
    top: 16,
  },
  month: { display: 'flex', alignItems: 'center', mb: 1, '& h2': { flex: 1 } },
  name: { m: 0, fontSize: { xs: 16, md: 17 }, letterSpacing: '-0.02em', fontWeight: 780, color: 'var(--app-text)' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', justifyItems: 'center', rowGap: { xs: 0, md: 0.5 } },
  weekday: { fontSize: 12, color: 'var(--app-text-muted)', py: 0.5 },
  day: {
    width: '100%',
    maxWidth: 36,
    height: { xs: 32, md: 36 },
    borderRadius: '10px',
    fontSize: 14,
    fontWeight: 650,
    '&.Mui-disabled': { color: '#9098a4', fontWeight: 500 },
    '&:enabled::after': {
      content: '""', position: 'absolute', bottom: 2,
      width: 4, height: 4, borderRadius: '50%', backgroundColor: 'var(--app-primary)',
    },
    '&[aria-current="date"]': { border: '1px solid var(--app-primary)', color: 'var(--app-primary)' },
    '&:hover': { backgroundColor: 'var(--app-primary-soft)' },
    '&[aria-pressed="true"]': {
      backgroundColor: 'var(--app-primary)',
      color: 'white',
      '&::after': { backgroundColor: 'currentColor' },
    },
    '&:focus-visible': { outline: '2px solid var(--app-primary)', outlineOffset: 1 },
  },
  clear: { mt: 1, fontSize: 13 },
  agenda: { display: 'grid', gap: 2.75, minWidth: 0, gridTemplateColumns: 'minmax(0, 1fr)' },
  label: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 1.5, fontSize: 13, color: 'var(--app-text-muted)' },
  count: { px: 0.875, py: 0.25, borderRadius: '7px', fontWeight: 750, fontSize: 12, backgroundColor: '#edeeef' },
  items: { ...surface, listStyle: 'none', m: 0, p: 0, overflow: 'hidden', '& > li + li': { borderTop: '1px solid var(--app-border)' } },
} as const;
