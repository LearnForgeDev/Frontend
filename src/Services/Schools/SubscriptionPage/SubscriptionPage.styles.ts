import { APP_MOBILE_NAV_HEIGHT_PX } from '@/Services/AppShell/AppShell.const';

export const page = {
  width: '100%',
  maxWidth: 1116,
  mx: 'auto',
  pb: { xs: '88px', md: 3 },
  color: 'var(--app-text)',
  '& .MuiAlert-root': { mb: 2, alignItems: 'center', flexWrap: 'wrap' },
  '& .MuiAlert-action': { gap: 1, flexWrap: 'wrap' },
  '& .MuiButton-root': { textTransform: 'none', fontWeight: 700 },
};

export const parent = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 1.5,
  mr: 1.5,
  fontSize: 16,
  fontWeight: 600,
  color: 'var(--app-text-muted)',
};

export const panel = {
  overflow: 'hidden',
  border: '1px solid var(--app-border)',
  borderRadius: { xs: '18px', md: '22px' },
  backgroundColor: 'var(--app-surface)',
};

export const heading = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 1,
  flexWrap: 'wrap',
  padding: { xs: '17px', md: '24px 28px' },
};

export const status = {
  display: 'flex',
  alignItems: 'center',
  mt: 0.75,
  gap: 1,
  fontSize: { xs: 13, sm: 14 },
  fontWeight: 700,
  '&::before': { content: '""', width: 8, height: 8, borderRadius: '50%', bgcolor: 'currentColor' },
};

export const footer = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 2,
  flexWrap: 'wrap',
  backgroundColor: '#eef3ff',
  color: '#415378',
  borderTop: '1px solid #dce5fc',
  padding: { xs: '14px 17px', md: '23px 28px' },
  fontSize: { xs: 13, md: 14 },
  lineHeight: 1.5,
  fontWeight: 500,
};

export const payment = {
  display: 'flex',
  gap: { xs: 1, sm: 3.5 },
  justifyContent: 'space-between',
  alignItems: 'center',
  ml: 'auto',
  position: { xs: 'fixed', md: 'static' },
  bottom: APP_MOBILE_NAV_HEIGHT_PX,
  left: 0,
  right: 0,
  zIndex: 1190,
  padding: { xs: '10px 18px', md: 0 },
  backgroundColor: { xs: 'var(--app-surface)', md: 'transparent' },
  borderTop: { xs: '1px solid var(--app-border)', md: 'none' },
  boxShadow: { xs: '0 -4px 16px rgba(29,37,48,.04)', md: 'none' },
};

export const amount = {
  display: 'flex',
  flexDirection: { xs: 'column-reverse', md: 'row' },
  alignItems: { md: 'baseline' },
  gap: { md: 1.5 },
  fontSize: { xs: 12, md: 14 },
  fontWeight: 600,
  '& strong': {
    color: 'var(--app-text)',
    fontSize: { xs: 20, md: 30 },
    lineHeight: 1.25,
    fontWeight: 800,
    fontVariantNumeric: 'tabular-nums',
    overflowWrap: 'anywhere',
  },
};

export const pay = {
  backgroundColor: 'var(--app-primary)',
  color: 'white',
  borderRadius: '14px',
  minHeight: 46,
  px: 2.5,
  width: { xs: '48%', md: 'auto' },
  maxWidth: { xs: 200, md: 'none' },
  fontSize: 15,
  whiteSpace: 'nowrap',
  '&:hover': { backgroundColor: 'var(--app-primary-strong)' },
};

export const groups = {
  color: 'var(--app-text-muted)',
  display: 'flex',
  alignItems: 'center',
  fontSize: { xs: 13, md: 14 },
  gap: 1,
  mt: { xs: 1.5, md: 2.5 },
  ml: 0.5,
};
