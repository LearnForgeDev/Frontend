import { Box, Typography } from '@mui/material';
import { ClipLoader } from 'react-spinners';
import { routeLoadingSx } from './RouteLoadingFallback.styles';

export default function RouteLoadingFallback({ inWorkspace = false }: { inWorkspace?: boolean }) {
  return (
    <Box role="status" aria-live="polite" sx={[routeLoadingSx, inWorkspace ? { flex: 1 } : { minHeight: '100vh' }]}>
      <ClipLoader color="var(--accent)" />
      <Typography color="text.secondary">Загрузка раздела…</Typography>
    </Box>
  );
}
