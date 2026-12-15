import type { SxProps, Theme } from '@mui/material/styles';

const NARROW = '@container (max-width: 760px)';
const COLUMNS = 'minmax(155px, 1.1fr) minmax(190px, 1.8fr) 126px 96px';
const ACCENT = 'var(--subscription-accent, #2859d8)';
const TEXT = 'var(--subscription-text, #1d2530)';
const MUTED = 'var(--subscription-muted, #5b6470)';
const LINE = 'var(--subscription-line, rgba(29, 37, 48, .11))';
const ROW_GRID = {
  display: 'grid',
  gridTemplateColumns: COLUMNS,
  alignItems: 'center',
  gap: '26px',
};

export const editorSx: SxProps<Theme> = {
  containerType: 'inline-size',
  color: TEXT,
  fontVariantNumeric: 'tabular-nums',
};

export const headerSx: SxProps<Theme> = {
  ...ROW_GRID,
  padding: '12px 28px',
  backgroundColor: 'var(--subscription-row-header, #f1efe9)',
  color: MUTED,
  fontSize: '13px',
  fontWeight: 700,
  '& > :nth-of-type(3)': { textAlign: 'center' },
  '& > :last-child': { textAlign: 'right' },
  [NARROW]: { display: 'none' },
};

export const rowsSx: SxProps<Theme> = {
  paddingInline: '28px',
  [NARROW]: { paddingInline: '17px' },
};

export const rowSx: SxProps<Theme> = {
  ...ROW_GRID,
  paddingBlock: '27px',
  '& + &': { borderTop: `1px solid ${LINE}` },
  [NARROW]: {
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    paddingBlock: '12px',
    borderTop: `1px solid ${LINE}`,
    gap: '5px 12px',
  },
};

export const metricSx: SxProps<Theme> = {
  display: 'grid',
  gap: '5px',
  '& strong': { fontSize: '16px', fontWeight: 750 },
  '& small': { fontSize: '14px' },
  [NARROW]: {
    gap: '3px',
    '& strong': { fontSize: '15px', lineHeight: 1.35 },
    '& small': { fontSize: '13px' },
  },
};

export const infoSx: SxProps<Theme> = {
  color: MUTED,
  fontSize: '15px',
  width: '26px',
  height: '26px',
  marginLeft: '1px',
  padding: 0,
  verticalAlign: 'middle',
};

export const sliderSx: SxProps<Theme> = {
  minWidth: 0,
  position: 'relative',
  paddingInline: '9px',
  '& input': {
    appearance: 'none',
    width: 'calc(100% + 18px)',
    height: '30px',
    margin: '0 -9px',
    display: 'block',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    position: 'relative',
    touchAction: 'pan-y',
    '&:disabled': { cursor: 'default' },
    '&:focus-visible': { outline: `2px solid ${ACCENT}`, borderRadius: '6px' },
  },
  '& input::-webkit-slider-thumb': {
    appearance: 'none',
    width: '18px',
    height: '18px',
    border: `4px solid ${ACCENT}`,
    borderRadius: '50%',
    backgroundColor: '#fff',
    boxShadow: '0 1px 3px #1623422b',
  },
  '& input::-moz-range-thumb': {
    width: '10px',
    height: '10px',
    border: `4px solid ${ACCENT}`,
    borderRadius: '50%',
    backgroundColor: '#fff',
    boxShadow: '0 1px 3px #1623422b',
  },
  '& input::-moz-range-track': { backgroundColor: 'transparent' },
  '& input:disabled::-webkit-slider-thumb': { opacity: 0.6 },
  '& input:disabled::-moz-range-thumb': { opacity: 0.6 },
  [NARROW]: { gridColumn: '1 / -1', gridRow: 2 },
};

export const trackSx: SxProps<Theme> = {
  position: 'absolute',
  height: '5px',
  inset: '12.5px 9px auto',
  backgroundColor: '#e4e6eb',
  borderRadius: '8px',
  pointerEvents: 'none',
  '& span': {
    display: 'block',
    height: '100%',
    borderRadius: 'inherit',
    backgroundColor: ACCENT,
  },
  '& i': {
    position: 'absolute',
    top: '50%',
    width: '3px',
    height: '3px',
    transform: 'translate(-50%, -50%)',
    borderRadius: '50%',
    backgroundColor: '#a4aab7',
  },
};

export const scaleSx: SxProps<Theme> = {
  display: 'flex',
  position: 'relative',
  height: '19px',
  color: MUTED,
  fontSize: '12px',
  fontWeight: 550,
  '& span': {
    position: 'absolute',
    whiteSpace: 'nowrap',
    transform: 'translateX(-50%)',
  },
  '& span:first-of-type': { transform: 'translateX(-3px)' },
  '& span:last-of-type:not(:first-of-type)': { transform: 'translateX(calc(-100% + 3px))' },
};

export const stepperSx: SxProps<Theme> = {
  display: 'inline-flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  height: '40px',
  border: '1px solid rgba(29, 37, 48, .21)',
  backgroundColor: 'var(--subscription-input, #fff)',
  borderRadius: '12px',
  '&:focus-within': {
    borderColor: ACCENT,
    boxShadow: '0 0 0 2px var(--subscription-accent-soft, #e9efff)',
  },
  '& button': {
    color: ACCENT,
    flexShrink: 0,
    width: '36px',
    height: '100%',
    borderRadius: '11px',
    '& svg': { fontSize: '18px' },
    '&:focus-visible': { outline: `2px solid ${ACCENT}`, outlineOffset: '-2px' },
  },
  '& input': {
    minWidth: 0,
    width: '52px',
    padding: 0,
    color: 'inherit',
    backgroundColor: 'transparent',
    textAlign: 'center',
    font: 'inherit',
    fontSize: '16px',
    fontWeight: 750,
    border: 0,
    outline: 'none',
    appearance: 'textfield',
    '&::-webkit-inner-spin-button, &::-webkit-outer-spin-button': { appearance: 'none', margin: 0 },
  },
  [NARROW]: {
    gridColumn: 2,
    gridRow: 1,
    '& button': { width: '34px' },
    '& input': { width: '42px' },
  },
};

export const subtotalSx: SxProps<Theme> = {
  textAlign: 'right',
  fontSize: '17px',
  '& strong': { fontWeight: 750 },
  '& small': {
    display: 'block',
    marginTop: '4px',
    color: MUTED,
    fontSize: '12px',
    whiteSpace: 'nowrap',
  },
  [NARROW]: {
    gridColumn: '1 / -1',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    fontSize: '15px',
    '& small': { order: -1, margin: 0, fontSize: '13px' },
  },
};

export const floorSx: SxProps<Theme> = {
  gridColumn: '2 / -1',
  margin: '-16px 0 0',
  color: 'var(--subscription-warning, #8b5510)',
  fontSize: '13px',
  [NARROW]: { gridColumn: '1 / -1', margin: 0 },
};
