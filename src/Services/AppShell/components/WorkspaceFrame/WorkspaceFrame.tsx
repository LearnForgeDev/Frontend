import { useState } from 'react';
import type { PropsWithChildren } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import { HeaderContext } from '../../hooks/useHeader';
import type { PageHeader } from '../../hooks/useHeader.type';
import * as S from '../../AppShell.styles';

export default function WorkspaceFrame({ children, fallbackHeader }: PropsWithChildren<{ fallbackHeader?: PageHeader }>) {
  const [registeredHeader, setHeader] = useState<PageHeader | null>(null);
  const header = registeredHeader ?? fallbackHeader;

  return <HeaderContext.Provider value={setHeader}>
    {header && <Box component="header" sx={S.headerSx}>
      {header.back && <IconButton aria-label={header.back.label} title={header.back.label} onClick={header.back.onClick} sx={S.backButtonSx}>
        <ArrowBackRoundedIcon />
      </IconButton>}
      <Typography component="h1" sx={S.headerTitleSx}>{header.title}</Typography>
      {header.actions && <Box sx={S.headerActionsSx}>{header.actions}</Box>}
    </Box>}
    <Box component="main" sx={header?.padded ? S.paddedContentSx : S.contentSx}>{children}</Box>
  </HeaderContext.Provider>;
}
