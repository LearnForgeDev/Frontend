import type { PropsWithChildren } from 'react';
import { Box, Paper, Typography } from '@mui/material';
import AutoStoriesRoundedIcon from '@mui/icons-material/AutoStoriesRounded';
import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded';
import Groups2RoundedIcon from '@mui/icons-material/Groups2Rounded';
import * as S from '../../Pages/AuthLayout/AuthLayout.styles';

export default function AuthFrame({ children }: PropsWithChildren) {
  return (
    <Box sx={S.pageSx}>
      <Box component="section" sx={S.introSx}>
        <Box sx={S.brandSx}>
          <Box sx={S.logoFrameSx}>
            <Box component="img" src="/brand-mark.png" alt="" sx={S.logoSx} />
          </Box>
          LearnForge
        </Box>
        <Box sx={S.introContentSx}>
          <Typography component="p" sx={S.eyebrowSx}>Рабочее пространство преподавателя</Typography>
          <Typography component="p" sx={S.heroTitleSx}>
            Всё для занятия — в одном спокойном месте
          </Typography>
          <Typography sx={S.heroTextSx}>
            Планируйте встречи, готовьте уроки и оставайтесь на связи со школой.
          </Typography>
          <Box sx={S.featureListSx}>
            <Box sx={S.featureSx}><CalendarMonthRoundedIcon />Расписание без лишних действий</Box>
            <Box sx={S.featureSx}><AutoStoriesRoundedIcon />Уроки и материалы рядом</Box>
            <Box sx={S.featureSx}><Groups2RoundedIcon />Школа всегда под рукой</Box>
          </Box>
        </Box>
      </Box>
      <Box component="main" sx={S.formPaneSx}>
        <Paper elevation={0} sx={S.paperSx}>{children}</Paper>
      </Box>
    </Box>
  );
}
