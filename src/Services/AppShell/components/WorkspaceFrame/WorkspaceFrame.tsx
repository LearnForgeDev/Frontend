import { Suspense, useState } from 'react';
import type { PropsWithChildren } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import RouteLoadingFallback from '@/Router/RouteLoadingFallback';
import { HeaderContext } from '../../hooks/useHeader';
import type { PageHeader } from '../../hooks/useHeader.type';
import * as S from '../../AppShell.styles';

export default function WorkspaceFrame({ children, fallbackTitle }: PropsWithChildren<{ fallbackTitle?: string }>) {
  const [header, setHeader] = useState<PageHeader | null>(null);
  const title = header?.title ?? fallbackTitle;
  const hasHeader = title !== undefined;

  return <HeaderContext.Provider value={setHeader}>
    <Box component="header" hidden={!hasHeader} sx={hasHeader ? S.headerSx : undefined}>
      {header?.back && <IconButton aria-label={header.back.label} title={header.back.label} onClick={header.back.onClick} sx={S.backButtonSx}>
        <ArrowBackRoundedIcon />
      </IconButton>}
      <Typography component="h1" sx={S.headerTitleSx}>{title}</Typography>
      {header?.actions && <Box sx={S.headerActionsSx}>{header.actions}</Box>}
    </Box>
    <Box component="main" sx={header?.padded ? S.paddedContentSx : S.contentSx}>
      <Suspense fallback={<RouteLoadingFallback />}>{children}</Suspense>
    </Box>
  </HeaderContext.Provider>;
}
